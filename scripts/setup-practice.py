"""Download a pinned MiniLM tokenizer and CPU graph. No remote model code."""
from hashlib import sha1, sha256
from pathlib import Path
from urllib.request import urlopen
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1] / ".local"
TARGET = ROOT / "practice-model"
REVISION = "1110a243fdf4706b3f48f1d95db1a4f5529b4d41"
BASE = "https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/resolve/" + REVISION + "/"
ASSETS = {
    "tokenizer.json": (466247, "cb202bfe2e3c98645018a6d12f182a434c9d3e02"),
    "onnx/model_quint8_avx2.onnx": (23046789, "b941bf19f1f1283680f449fa6a7336bb5600bdcd5f84d10ddc5cd72218a0fd21"),
}


def valid(data, size, digest):
    if len(data) != size:
        return False
    if len(digest) == 40:
        return sha1(b"blob %d\0" % size + data).hexdigest() == digest
    return sha256(data).hexdigest() == digest


def install():
    if not all((ROOT / "media-python" / module).is_dir() for module in ("onnxruntime", "numpy", "tokenizers")):
        subprocess.run([sys.executable, "-m", "pip", "install", "--target", str(ROOT / "practice-python"),
                        "-r", str(Path(__file__).with_name("practice-requirements.txt"))], check=True)
    TARGET.mkdir(parents=True, exist_ok=True)
    for name, (size, digest) in ASSETS.items():
        target = TARGET / Path(name).name
        if target.exists() and valid(target.read_bytes(), size, digest):
            continue
        with urlopen(BASE + name, timeout=45) as response:
            data = response.read(size + 1)
        if not valid(data, size, digest):
            raise ValueError("Unexpected model asset: " + name)
        temp = target.with_suffix(".part")
        temp.write_bytes(data)
        temp.replace(target)
    print("Verified MiniLM assets for local practice.")


if __name__ == "__main__":
    install()
