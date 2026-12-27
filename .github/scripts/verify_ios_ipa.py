"""Check the device SDK of the actual PocketCart IPA before EAS Submit."""
import json
import plistlib
import re
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path
from uuid import UUID

from testflight_build import eas


def verify_ipa(source, bundle_id):
    # Ignore frameworks, extensions and other nested Info.plist files.
    with zipfile.ZipFile(source) as ipa:
        matches = [item for item in ipa.infolist()
                   if re.fullmatch(r"Payload/[^/]+\.app/Info\.plist", item.filename)]
        if len(matches) != 1 or matches[0].file_size > 1024 * 1024:
            raise ValueError("Expected a single main app Info.plist in the IPA")
        info = plistlib.loads(ipa.read(matches[0]))
    if info.get("CFBundleIdentifier") != bundle_id:
        raise ValueError("IPA does not match the configured iOS bundle ID")
    sdk = info.get("DTSDKName", "")
    xcode = info.get("DTXcode", "")
    version = re.fullmatch(r"iphoneos(\d+)(?:\.\d+){1,2}", sdk)
    if not version or int(version[1]) < 27 or not re.fullmatch(r"\d{4}", xcode) or int(xcode) < 2700:
        raise ValueError(f"Rebuild with iOS SDK 27+ and Xcode 27+ (IPA has {sdk or 'unknown SDK'}, "
                         f"DTXcode {xcode or 'unknown'})")
    print(f"Verified {bundle_id} build {info.get('CFBundleVersion')} with {sdk} (DTXcode {xcode})")


def verify_target(flag, target, expo):
    bundle_id = expo["ios"]["bundleIdentifier"]
    if flag == "--path":
        return verify_ipa(target, bundle_id)
    if flag != "--id":
        raise ValueError("Expected an IPA path or EAS build ID")

    build_id = str(UUID(target))
    build = eas("build:view", build_id)
    if (build["id"] != build_id or build["app"]["id"] != expo["extra"]["eas"]["projectId"]
            or build["platform"] != "IOS" or build["status"] != "FINISHED"
            or build["distribution"] != "STORE" or build["isForIosSimulator"] is not False):
        raise ValueError("Expected a completed iOS store build for this EAS project")
    url = build["artifacts"]["buildUrl"]
    if not url or not url.startswith("https://"):
        raise ValueError("Missing HTTPS download for the selected EAS artifact")
    # EAS sdkVersion identifies Expo, not the Apple SDK used by the compiler.
    with tempfile.TemporaryFile() as ipa:
        result = subprocess.run(
            ["curl", "--proto", "=https", "--fail", "--silent", "--show-error",
             "--location", "--max-time", "180", url], stdout=ipa,
        )
        if result.returncode:
            raise ValueError("Could not download the selected EAS artifact for SDK verification")
        verify_ipa(ipa, bundle_id)


if __name__ == "__main__":
    try:
        flag, target = sys.argv[1:]
        verify_target(flag, target, json.loads(Path("app.json").read_text())["expo"])
    except (KeyError, OSError, TypeError, ValueError, plistlib.InvalidFileException,
            subprocess.CalledProcessError, zipfile.BadZipFile) as error:
        sys.exit(f"iOS submission blocked. {error}")
