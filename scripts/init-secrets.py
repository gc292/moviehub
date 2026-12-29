"""Generate local credentials for a fresh installation. Never replace existing files."""
import json
import os
import secrets
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def credentials():
    return {name: secrets.token_hex(32) for name in (
        "USERS_ROOT_PASSWORD", "USERS_DB_PASSWORD",
        "RECS_ROOT_PASSWORD", "RECS_DB_PASSWORD", "JWT_SECRET",
    )}


def initialize(files):
    existing = [path for path in files if path.exists()]
    if existing:
        if len(existing) != len(files):
            raise SystemExit("Incomplete Kubernetes secrets. Restore the missing files before deploying.")
        return
    for path, content in files.items():
        with path.open("x", encoding="utf-8") as file:
            file.write(content)


def main():
    os.umask(0o077)
    env = "".join(f"{key}={value}\n" for key, value in credentials().items())
    initialize({ROOT / ".env": env})
    values = credentials()
    manifests = {}
    for service in ("users", "recs"):
        database = values[service.upper() + "_DB_PASSWORD"]
        for suffix, data in {
            "db": {"MARIADB_ROOT_PASSWORD": values[service.upper() + "_ROOT_PASSWORD"],
                   "MARIADB_PASSWORD": database},
            "svc": {"DB_PASSWORD": database, "JWT_SECRET": values["JWT_SECRET"]},
        }.items():
            directory = f"{service}-{suffix}"
            name = directory + "-secret"
            manifest = {"apiVersion": "v1", "kind": "Secret", "metadata": {"name": name},
                        "type": "Opaque", "stringData": data}
            manifests[ROOT / "k8s" / directory / (name + ".yaml")] = json.dumps(manifest, indent=2) + "\n"
    initialize(manifests)


if __name__ == "__main__":
    main()
