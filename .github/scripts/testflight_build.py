"""Prepare the iOS runner checkout and identify its finished EAS artifact."""
import json
import os
import plistlib
import sys
from pathlib import Path
from uuid import UUID


def prepare(status, expo, native, submit):
    ios = expo["ios"]
    version = ios.get("version", expo["version"])
    if (native["CFBundleShortVersionString"], native["CFBundleVersion"]) != (version, ios["buildNumber"]):
        raise ValueError("Expo and native iOS versions must match")
    if status["ascAppIdentifier"] != submit["ascAppId"]:
        raise ValueError("Unexpected App Store Connect app")
    # PocketCart uses increasing integer build numbers, including across version changes.
    used = [int(row["buildNumber"]) for row in status["testFlightBuilds"]]
    next_number = str(max(int(ios["buildNumber"]), max(used, default=0) + 1))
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


def main():
    mode, json_path = sys.argv[1:]
    data = json.loads(Path(json_path).read_text())
    config_path = Path("app.json")
    config = json.loads(config_path.read_text())
    expo = config["expo"]
    if mode == "prepare":
        plist_path = Path("ios/PocketCart/Info.plist")
        native = plistlib.loads(plist_path.read_bytes())
        submit = json.loads(Path("eas.json").read_text())["submit"]["production"]["ios"]
        number = prepare(data["ios"], expo, native, submit)
        config_path.write_text(json.dumps(config, ensure_ascii=False, indent=2) + "\n")
        plist_path.write_bytes(plistlib.dumps(native, sort_keys=False))
        print(f"Prepared iOS build {number} in the runner checkout.")
    elif mode == "artifact":
        print(artifact_id(data, expo, os.environ["GITHUB_SHA"]))
    else:
        raise ValueError("Expected prepare or artifact")


if __name__ == "__main__":
    main()
