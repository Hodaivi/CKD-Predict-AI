import hashlib
import json
from pathlib import Path
from app.core import BASE, FEATURES, THRESHOLD

def test_model_manifest_checksum():
    d = BASE/'model'
    meta = json.loads((d/'manifest.json').read_text(encoding='utf8'))
    artifact = d/meta['filename']
    assert hashlib.sha256(artifact.read_bytes()).hexdigest()==meta['sha256']
    assert meta['features']==FEATURES
    assert meta['threshold']==THRESHOLD
