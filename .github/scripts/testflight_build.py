"""Prepare the iOS runner checkout and identify its finished EAS artifact."""
import json
import os
import plistlib
import subprocess
import sys
import time
from pathlib import Path
from uuid import UUID


def prepare(status, expo, native, submit, *, original_number=None):
    ios = expo["ios"]
    version = ios.get("version", expo["version"])
    if (native["CFBundleShortVersionString"], native["CFBundleVersion"]) != (version, ios["buildNumber"]):
        raise ValueError("Expo and native iOS versions must match")
    if status["ascAppIdentifier"] != submit["ascAppId"]:
        raise ValueError("Unexpected App Store Connect app")
    # Apple may already show the original upload when a run retries its availability check.
    used = [int(row["buildNumber"]) for row in status["testFlightBuilds"]]
    next_number = original_number or str(max(int(ios["buildNumber"]), max(used, default=0) + 1))
    ios["buildNumber"] = native["CFBundleVersion"] = next_number
    return next_number


def artifact_id(builds, expo, sha):
    build, = builds
    ios = expo["ios"]
    expected = {
        "platform": "IOS", "status": "FINISHED", "distribution": "STORE",
        "isForIosSimulator": False, "gitCommitHash": sha,
        "appIdentifier": ios["bundleIdentifier"], "appBuildVersion": ios["buildNumber"],
        "appVersion": ios.get("version", expo["version"]), "buildProfile": "production-local",
    }
    for key, value in expected.items():
        if build[key] != value:
            raise ValueError(f"EAS build does not match the release ({key})")
    if build["app"]["id"] != expo["extra"]["eas"]["projectId"] or not build["artifacts"]["buildUrl"]:
        raise ValueError("Missing artifact or incorrect EAS project")
    return str(UUID(build["id"]))


def eas(*args):
    result = subprocess.run(
        ["node", "scripts/eas-cli.mjs", *args, "--json"],
        check=True, stdout=subprocess.PIPE, text=True,
    )
    return json.loads(result.stdout)


def find_run_build(sha, prefix):
    # Scope retries to this dispatch. Another dispatch at the same SHA is a new release.
    offset = 0
    match = None
    while True:
        page = eas("build:list", "--platform", "ios", "--build-profile", "production-local",
                   "--git-commit-hash", sha, "--limit", "50", "--offset", str(offset), "--non-interactive")
        for build in page:
            message = build.get("message") or ""
            if not message.startswith(prefix) or build["status"] in ("CANCELED", "ERRORED"):
                continue
            number = message[len(prefix):]
            if match is not None or not number.isascii() or not number.isdecimal() or int(number) < 1:
                raise ValueError("Ambiguous build or invalid build number for this workflow run")
            match = (build, number)
        if len(page) < 50:
            return match
        offset += len(page)


def verified_build(expo, sha, message, previous):
    if previous is None:
        builds = eas("build", "--platform", "ios", "--profile", "production-local", "--message", message,
                     "--wait", "--non-interactive")
        build, = builds
    else:
        build = previous
        target = str(UUID(build["id"]))
        print(f"Resuming EAS build {target} for this workflow run.", file=sys.stderr)
        while build["status"] in ("NEW", "IN_QUEUE", "IN_PROGRESS", "PENDING_CANCEL"):
            time.sleep(30)
            build = eas("build:view", target)
            if build["id"] != target:
                raise ValueError("EAS returned a different build")
    if build.get("message") != message:
        raise ValueError("EAS build does not match the workflow run and requested number")
    return artifact_id([build], expo, sha)


def main():
    mode, json_path = sys.argv[1:]
    data = json.loads(Path(json_path).read_text())
    config_path = Path("app.json")
    config = json.loads(config_path.read_text())
    expo = config["expo"]
    if mode in ("prepare", "release"):
        previous = None
        original_number = None
        if mode == "release":
            sha = os.environ["GITHUB_SHA"]
            prefix = f"TestFlight {os.environ['GITHUB_REPOSITORY']} run {os.environ['GITHUB_RUN_ID']} build "
            if int(os.environ["GITHUB_RUN_ATTEMPT"]) > 1:
                recovered = find_run_build(sha, prefix)
                if recovered:
                    previous, original_number = recovered
        plist_path = Path("ios/PocketCart/Info.plist")
        native = plistlib.loads(plist_path.read_bytes())
        submit = json.loads(Path("eas.json").read_text())["submit"]["production"]["ios"]
        number = prepare(data["ios"], expo, native, submit, original_number=original_number)
        config_path.write_text(json.dumps(config, ensure_ascii=False, indent=2) + "\n")
        plist_path.write_bytes(plistlib.dumps(native, sort_keys=False))
        print(f"Prepared iOS build {number} in the runner checkout.", file=sys.stderr)
        if mode == "release":
            print(verified_build(expo, sha, prefix + number, previous))
    elif mode == "artifact":
        print(artifact_id(data, expo, os.environ["GITHUB_SHA"]))
    else:
        raise ValueError("Expected prepare, release or artifact")


if __name__ == "__main__":
    main()
