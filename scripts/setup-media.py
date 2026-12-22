"""Install a project-local media runtime and verify offline Whisper assets."""
import hashlib
from pathlib import Path
import subprocess
import sys
from urllib.request import urlretrieve

root = Path(__file__).resolve().parents[1]
local = root / ".local"
model = local / "whisper-tiny"
model.mkdir(parents=True, exist_ok=True)
subprocess.run([sys.executable, "-m", "pip", "install", "--target", str(local / "media-python"),
                "-r", str(root / "scripts/media-requirements.txt")], check=True)
files = {
    "config.json": "A73A28CDFE1C43CCC7202FA333D1F89C202477271407AE9A7F19AFA52039CAC8",
    "model.bin": "DCB76C6586FC06CBDAC6DD21F14CFD129CC4CDD9DCE19BF4FFA62E59CBE6E6D1",
    "tokenizer.json": "FB7B63191E9BB045082C79FD742A3106A12C99513AB30DF4A0D47FA6CB6FD0AB",
    "vocabulary.txt": "34CE3FE1C5041027B3F8D42912270993F986DBC4BB34CF27F951E34A1E453913",
}


def valid(asset, digest):
    if not asset.is_file():
        return False
    with asset.open("rb") as handle:
        return hashlib.file_digest(handle, "sha256").hexdigest().upper() == digest


for name, expected in files.items():
    target = model / name
    if not valid(target, expected):
        temp = target.with_suffix(".part")
        urlretrieve("https://huggingface.co/Systran/faster-whisper-tiny/resolve/main/" + name, temp)
        if not valid(temp, expected):
            raise ValueError("Unexpected Whisper asset digest for " + name)
        temp.replace(target)
print("Local interview media dependencies and model are ready.")
