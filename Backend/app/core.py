"""Machine learning inference and local tree-path explanation. No training on incoming requests."""
from __future__ import annotations

import hashlib
import json
from pathlib import Path
import warnings

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.exceptions import InconsistentVersionWarning

BASE = Path(__file__).resolve().parent
MODEL_DIR = BASE / "model"
FEATURES = ["age", "htn", "dm", "bp", "sc", "al", "bgr", "hemo"]
THRESHOLD = 0.35
PROB_CLIP_MIN = 0.015
PROB_CLIP_MAX = 0.985

FEATURE_META_VI = {
    "age": ("Tuổi", "năm"),
    "htn": ("Tiền sử tăng huyết áp", ""),
    "dm": ("Tiền sử tiểu đường", ""),
    "bp": ("Huyết áp", "mmHg"),
    "sc": ("Creatinine máu", "mg/dL"),
    "al": ("Albumin nước tiểu", "Mức"),
    "bgr": ("Đường huyết ngẫu nhiên", "mg/dL"),
    "hemo": ("Huyết sắc tố (Hemoglobin)", "g/dL"),
}


class ModelLoadError(RuntimeError):
    pass


def _format_vi_number(val: float) -> str:
    if float(val).is_integer():
        return str(int(val))
    return f"{round(float(val), 4):.4g}".replace(".", ",") if abs(val) >= 0.001 else str(val).replace(".", ",")


def _format_feature_value_vi(feature: str, raw_val: object) -> str:
    if feature in ("htn", "dm"):
        return "Có" if str(raw_val).strip().lower() == "yes" else "Không"
    if feature == "al":
        return f"Mức {int(float(raw_val))}"
    _, unit = FEATURE_META_VI[feature]
    num_str = str(raw_val).replace(".", ",")
    return f"{num_str} {unit}".strip()


def _build_factor_explanation_vi(
    feature: str,
    label_vi: str,
    value_display: str,
    contribution: float,
) -> tuple[str, str]:
    if contribution > 1e-4:
        direction = "increase"
        text = (
            f"{label_vi} ({value_display}) đang góp phần làm tăng điểm đánh giá "
            "của mô hình theo dữ liệu nghiên cứu UCI."
        )
    elif contribution < -1e-4:
        direction = "decrease"
        text = (
            f"{label_vi} ({value_display}) đang góp phần kéo giảm điểm đánh giá "
            "của mô hình theo dữ liệu nghiên cứu UCI."
        )
    else:
        direction = "neutral"
        text = f"{label_vi} ({value_display}) hầu như ít ảnh hưởng đến điểm phân loại lần này."
    return direction, text


class Predictor:
    def __init__(self, model_dir: Path = MODEL_DIR):
        manifest_path = model_dir / "manifest.json"
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        if manifest["features"] != FEATURES or manifest["threshold"] != THRESHOLD:
            raise ModelLoadError("Model manifest does not match frozen CKD-8 specification")
        if sklearn.__version__ != manifest["sklearn_version"]:
            raise ModelLoadError(
                f"Wrong scikit-learn version: installed {sklearn.__version__}; "
                f"required {manifest['sklearn_version']}. Create a clean virtualenv and pip install requirements.txt"
            )
        model_path = model_dir / manifest["filename"]
        if not model_path.is_file():
            raise ModelLoadError("Model file missing: " + str(model_path))
        digest = hashlib.sha256(model_path.read_bytes()).hexdigest()
        if digest != manifest["sha256"]:
            raise ModelLoadError("Model SHA256 checksum mismatch. Refusing to load")
        # joblib uses pickle: never load user-provided/untrusted model files.
        with warnings.catch_warnings():
            warnings.simplefilter("error", InconsistentVersionWarning)
            self.pipeline = joblib.load(model_path)
        if not hasattr(self.pipeline, "predict_proba"):
            raise ModelLoadError("Model does not expose predict_proba")
        self.model_version = manifest["version"]

    def score(self, values: dict) -> float:
        frame = pd.DataFrame([{k: values[k] for k in FEATURES}], columns=FEATURES)
        proba = self.pipeline.predict_proba(frame)
        classes = list(self.pipeline.classes_)
        if 1 not in classes:
            raise ModelLoadError("Trained model has no positive CKD class (1)")
        prob = float(proba[0, classes.index(1)])
        if not 0 <= prob <= 1:
            raise ModelLoadError("Model returned invalid probability")
        return float(np.clip(prob, PROB_CLIP_MIN, PROB_CLIP_MAX))

    def explain(self, values: dict, top_k: int = 5) -> dict:
        """
        Compute local tree-path contributions (Saabas attribution) across underlying
        RandomForest trees, aligned monotonically to the calibrated & clamped score.
        """
        frame = pd.DataFrame([{k: values[k] for k in FEATURES}], columns=FEATURES)
        preprocessor = self.pipeline.named_steps.get("preprocessor")
        clf = self.pipeline.named_steps.get("model")

        if preprocessor is None or clf is None:
            return {"method": "unavailable", "base_value": None, "all_contributions": {}, "top_factors": []}

        if hasattr(clf, "calibrated_classifiers_"):
            rf_models = [cc.estimator for cc in clf.calibrated_classifiers_]
            calibrators = [cc.calibrators[0] for cc in clf.calibrated_classifiers_]
        elif hasattr(clf, "estimators_"):
            rf_models = [clf]
            calibrators = []
        else:
            return {"method": "unavailable", "base_value": None, "all_contributions": {}, "top_factors": []}

        transformed = preprocessor.transform(frame)
        if hasattr(transformed, "toarray"):
            transformed = transformed.toarray()

        feat_names = list(preprocessor.get_feature_names_out())
        classes = list(clf.classes_)
        if 1 not in classes:
            raise ModelLoadError("Trained model has no positive CKD class (1)")
        ckd_idx = classes.index(1)

        n_transformed = transformed.shape[1]
        contrib = np.zeros(n_transformed, dtype=float)
        raw_base = 0.0
        total_trees = 0

        for rf in rf_models:
            for est in rf.estimators_:
                tree = est.tree_
                node_indices = est.decision_path(transformed).indices
                vals = tree.value[:, 0, :]
                totals = np.maximum(vals.sum(axis=1), 1e-12)
                probs = vals[:, ckd_idx] / totals
                raw_base += float(probs[node_indices[0]])
                for step_idx in range(len(node_indices) - 1):
                    parent_node = node_indices[step_idx]
                    child_node = node_indices[step_idx + 1]
                    feat_idx = int(tree.feature[parent_node])
                    if feat_idx >= 0:
                        contrib[feat_idx] += float(probs[child_node] - probs[parent_node])
                total_trees += 1

        raw_base /= max(total_trees, 1)
        contrib /= max(total_trees, 1)
        raw_prob = raw_base + float(contrib.sum())
        target_prob = self.score(values)

        if calibrators:
            cal_base = float(np.mean([cal.predict([raw_base])[0] for cal in calibrators]))
            cal_base = float(np.clip(cal_base, PROB_CLIP_MIN, PROB_CLIP_MAX))
        else:
            cal_base = raw_base

        delta_raw = raw_prob - raw_base
        delta_target = target_prob - cal_base
        if abs(delta_raw) > 1e-9:
            contrib = contrib * (delta_target / delta_raw)
        base_value = cal_base

        aggregated = {feat: 0.0 for feat in FEATURES}
        for out_name, col_contrib in zip(feat_names, contrib):
            raw_part = out_name.split("__", 1)[-1]
            orig_feat = raw_part.split("_", 1)[0] if raw_part.startswith(("htn_", "dm_")) else raw_part
            if orig_feat in aggregated:
                aggregated[orig_feat] += float(col_contrib)

        total_abs = sum(abs(v) for v in aggregated.values())
        ranked = sorted(aggregated.items(), key=lambda item: abs(item[1]), reverse=True)

        top_factors = []
        for feat, val_contrib in ranked[:top_k]:
            label_vi, _ = FEATURE_META_VI[feat]
            value_display = _format_feature_value_vi(feat, values[feat])
            direction, explanation_vi = _build_factor_explanation_vi(
                feat, label_vi, value_display, val_contrib
            )
            impact_percent = round((abs(val_contrib) / total_abs) * 100.0, 1) if total_abs > 1e-9 else 0.0
            top_factors.append(
                {
                    "feature": feat,
                    "label_vi": label_vi,
                    "value_display": value_display,
                    "contribution": round(val_contrib, 6),
                    "impact_percent": impact_percent,
                    "direction": direction,
                    "explanation_vi": explanation_vi,
                }
            )

        return {
            "method": "tree_path_saabas",
            "base_value": round(base_value, 6),
            "all_contributions": {k: round(v, 6) for k, v in aggregated.items()},
            "top_factors": top_factors,
        }
