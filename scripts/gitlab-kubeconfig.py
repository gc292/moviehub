#!/usr/bin/env python3
"""Synchronize the bootstrapped cluster's access with Group 22 GitLab CI variables."""
import getpass
import json
import os
from pathlib import Path
import subprocess
import sys
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen

API = "https://gitlab.rnl.tecnico.ulisboa.pt/api/v4/projects/27177"
ROOT = Path(__file__).resolve().parent.parent
TOKEN_FILE = Path.home() / ".config/g22-gitlab-runner/gitlab-api-token"


def request(token, path="", method="GET", data=None):
    body = json.dumps(data).encode() if data is not None else None
    req = Request(API + path, data=body, method=method, headers={
        "PRIVATE-TOKEN": token, "Content-Type": "application/json",
    })
    with urlopen(req, timeout=30) as response:
        return json.load(response)


def main():
    kubeconfig = ROOT / "ansible/kubeconfig"
    value = kubeconfig.read_text()
    context = subprocess.check_output([
        "kubectl", "--kubeconfig=" + str(kubeconfig), "config", "current-context",
    ], text=True).strip()
    if not value.strip() or not context:
        raise RuntimeError("The generated kubeconfig or current context is empty.")

    token = os.environ.get("GITLAB_TOKEN", "").strip()
    save_token = False
    if not token and TOKEN_FILE.exists():
        token = TOKEN_FILE.read_text().strip()
    if not token:
        print("Create a GitLab access token with api scope and Maintainer access to Group 22.")
        print("It will be stored privately outside the repository for future provision runs.")
        token = getpass.getpass("GitLab API token (not Docker Hub or runner token): ").strip()
        save_token = True
    if not token:
        raise RuntimeError("A GitLab API token is required.")

    project = request(token)
    branch = request(token, "/repository/branches/" + quote(project["default_branch"], safe=""))
    if not branch["protected"]:
        raise RuntimeError("Protect the default branch in GitLab before storing deployment credentials.")

    for key, content, kind in [("KUBECONFIG", value, "file"),
                                ("KUBE_CONTEXT", context, "env_var")]:
        path = "/variables/" + key + "?" + urlencode({"filter[environment_scope]": "*"})
        try:
            request(token, path)
            method = "PUT"
        except HTTPError as error:
            if error.code != 404:
                raise
            method = "POST"
        request(token, path if method == "PUT" else "/variables", method, {
            "key": key, "value": content, "variable_type": kind,
            "protected": True, "raw": True, "masked": False, "environment_scope": "*",
        })
        print(key + " synchronized (protected; expansion disabled).")

    if save_token:
        TOKEN_FILE.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
        TOKEN_FILE.parent.chmod(0o700)
        fd = os.open(TOKEN_FILE, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w") as output:
            output.write(token + "\n")
        TOKEN_FILE.chmod(0o600)
    print("GitLab deployment access is configured. No pipeline was triggered.")


if __name__ == "__main__":
    try:
        main()
    except RuntimeError as error:
        sys.exit(str(error))
    except HTTPError as error:
        sys.exit("GitLab API HTTP {}. Check token scope, expiry and project permissions."
                 .format(error.code))
    except (OSError, URLError, ValueError, subprocess.CalledProcessError, KeyError) as error:
        # Do not print API response bodies or kubeconfig/token values.
        sys.exit("CI configuration failed ({}). Check kubeconfig, kubectl and network access."
                 .format(type(error).__name__))
