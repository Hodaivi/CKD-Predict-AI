"""Race-free CKD-EPI 2021 eGFR calculation and KDIGO G1-G5 classification (educational support only)."""
from __future__ import annotations

from typing import Any, Literal


def calculate_egfr_ckd_epi_2021(
    *,
    sc_mg_dl: float,
    age: int,
    gender: Literal["male", "female"],
) -> dict[str, Any]:
    """Compute estimated Glomerular Filtration Rate using the CKD-EPI 2021 creatinine equation."""
    if sc_mg_dl <= 0:
        raise ValueError("Creatinine phải lớn hơn 0 mg/dL để tính eGFR.")
    if age < 1:
        raise ValueError("Tuổi phải lớn hơn hoặc bằng 1.")

    if gender == "female":
        kappa = 0.7
        alpha = -0.241
        sex_factor = 1.012
    else:
        kappa = 0.9
        alpha = -0.302
        sex_factor = 1.000

    ratio = float(sc_mg_dl) / kappa
    egfr = (
        142.0
        * (min(ratio, 1.0) ** alpha)
        * (max(ratio, 1.0) ** -1.200)
        * (0.9938 ** int(age))
        * sex_factor
    )
    egfr_value = round(egfr, 1)

    if egfr_value >= 90.0:
        egfr_stage = "G1 - Chức năng lọc bình thường"
        egfr_explanation_vi = (
            "Độ lọc cầu thận ước tính đang ở mức bình thường (từ 90 trở lên). "
            "Nếu các chỉ số nước tiểu và huyết áp ổn định, thận đang lọc máu khá tốt; "
            "bạn vẫn nên khám sức khỏe định kỳ để theo dõi lâu dài."
        )
    elif egfr_value >= 60.0:
        egfr_stage = "G2 - Giảm nhẹ"
        egfr_explanation_vi = (
            "Độ lọc cầu thận giảm nhẹ so với mức lý tưởng (khoảng 60 đến dưới 90). "
            "Ở nhiều người trưởng thành lớn tuổi, mức này có thể gặp tự nhiên; "
            "bạn nên giữ huyết áp, đường huyết ổn định và kiểm tra lại định kỳ cùng bác sĩ."
        )
    elif egfr_value >= 45.0:
        egfr_stage = "G3a - Giảm nhẹ đến trung bình"
        egfr_explanation_vi = (
            "Khả năng lọc của thận đang giảm ở mức nhẹ đến trung bình (45 đến dưới 60). "
            "Bạn nên sắp xếp khám chuyên khoa Nội hoặc Thận – Tiết niệu sớm để bác sĩ đánh giá nguyên nhân "
            "và hướng dẫn chế độ ăn uống, bảo vệ thận phù hợp."
        )
    elif egfr_value >= 30.0:
        egfr_stage = "G3b - Giảm trung bình đến nặng"
        egfr_explanation_vi = (
            "Khả năng lọc của thận đang giảm đáng kể (30 đến dưới 45). "
            "Bạn cần đi khám chuyên khoa Thận sớm để được theo dõi sát, điều chỉnh thuốc an toàn cho thận "
            "và tránh tự ý dùng thuốc giảm đau hay thực phẩm chức năng."
        )
    elif egfr_value >= 15.0:
        egfr_stage = "G4 - Giảm nặng"
        egfr_explanation_vi = (
            "Độ lọc cầu thận ước tính giảm nặng (15 đến dưới 30). "
            "Bạn nên đến cơ sở y tế chuyên khoa Thận trong thời gian sớm nhất để được bác sĩ thăm khám trực tiếp, "
            "xét nghiệm kiểm tra đầy đủ và lên kế hoạch chăm sóc chuyên sâu."
        )
    else:
        egfr_stage = "G5 - Suy thận giai đoạn cuối"
        egfr_explanation_vi = (
            "Chỉ số ước tính rất thấp (dưới 15). "
            "Bạn cần liên hệ ngay với bác sĩ chuyên khoa Thận hoặc đến bệnh viện uy tín để được kiểm tra trực tiếp "
            "và tư vấn hướng điều trị kịp thời."
        )

    return {
        "egfr_value": egfr_value,
        "egfr_stage": egfr_stage,
        "egfr_explanation_vi": egfr_explanation_vi,
    }
