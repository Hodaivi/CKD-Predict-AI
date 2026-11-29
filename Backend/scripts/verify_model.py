"""Run under exact project dependencies: python -m scripts.verify_model"""
from app.core import Predictor

if __name__ == '__main__':
    model = Predictor()
    demo = {'age': 55, 'htn': 'yes', 'dm': 'no', 'bp': 80.0,
            'sc': 1.3, 'al': 1, 'bgr': 120.0, 'hemo': 12.5}
    print('Model version:', model.model_version)
    print('Model score (demo only):', model.score(demo))
    print('Do not interpret this synthetic example as medical advice.')
