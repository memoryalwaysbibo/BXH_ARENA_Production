#!/usr/bin/env python3
"""Build the independent recovery source archive locally; no cloud access or deployment."""
import argparse
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[2]
FILES = ("registration-flow-v2/backend/prestart-recovery-binding.cjs",
         "registration-flow-v2/backend/prestart-recovery.cjs",
         "modules/main-app/bracket-commit.js")
PACKAGE = {"name": "bxh-prestart-recovery", "private": True, "main": "index.cjs",
           "engines": {"node": "22"}, "dependencies": {"firebase-admin": "14.4.0", "firebase-functions": "7.3.2"}}

def assemble(output):
    files = {name: (ROOT / name).read_bytes() for name in FILES}
    files["index.cjs"] = (ROOT / "registration-flow-v2/recovery-entrypoint.cjs").read_bytes()
    files["package.json"] = (json.dumps(PACKAGE, sort_keys=True) + "\n").encode()
    output.mkdir(parents=True, exist_ok=False)
    archive = output / "function-source.zip"
    with ZipFile(archive, "w", compression=ZIP_DEFLATED) as z:
        for name, content in sorted(files.items()):
            entry = ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
            entry.compress_type = ZIP_DEFLATED
            z.writestr(entry, content)
    manifest = {"entrypoint": "registrationPrestartRecoveryV1", "deployed": False, "productionWrites": 0,
                "archiveSha256": hashlib.sha256(archive.read_bytes()).hexdigest(),
                "files": {name: hashlib.sha256(content).hexdigest() for name, content in sorted(files.items())}}
    (output / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    return manifest

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("output", type=Path)
    print(json.dumps(assemble(parser.parse_args().output), indent=2))
