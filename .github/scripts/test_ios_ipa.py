import io
import plistlib
import subprocess
import unittest
import zipfile
from unittest.mock import patch
from uuid import uuid4

from verify_ios_ipa import verify_ipa, verify_target


class IpaSdkTests(unittest.TestCase):
    info = dict(CFBundleIdentifier="com.example.app", CFBundleVersion="33",
                DTSDKName="iphoneos27.2", DTXcode="2720", MinimumOSVersion="15.1")

    def ipa(self, metadata, *, copies=1, fmt=plistlib.FMT_BINARY):
        data = io.BytesIO()
        with zipfile.ZipFile(data, "w") as ipa:
            ipa.writestr("Payload/App.app/Frameworks/Helper.framework/Info.plist",
                         plistlib.dumps(self.info))
            for index in range(copies):
                ipa.writestr(f"Payload/App{index}.app/Info.plist", plistlib.dumps(metadata, fmt=fmt))
        return data

    def test_device_sdk_is_independent_of_the_deployment_target(self):
        verify_ipa(self.ipa(self.info), "com.example.app")
        verify_ipa(self.ipa(dict(self.info, DTSDKName="iphoneos28.0", DTXcode="2800"),
                            fmt=plistlib.FMT_XML), "com.example.app")

    def test_old_missing_or_ambiguous_main_app_metadata_blocks_submission(self):
        for change in [dict(DTSDKName="iphoneos26.2", DTXcode="2620"),
                       dict(DTSDKName="iphoneos26.2"), dict(DTXcode="2620"),
                       dict(DTSDKName="iphonesimulator27.2"), dict(DTSDKName="iphoneos27beta"),
                       dict(CFBundleIdentifier="other")]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                verify_ipa(self.ipa(dict(self.info, **change)), "com.example.app")
        for missing in ["DTSDKName", "DTXcode"]:
            with self.subTest(missing=missing), self.assertRaises(ValueError):
                verify_ipa(self.ipa({k: v for k, v in self.info.items() if k != missing}), "com.example.app")
        for copies in [0, 2]:
            with self.assertRaises(ValueError):
                verify_ipa(self.ipa(self.info, copies=copies), "com.example.app")

    def test_cloud_check_downloads_only_the_selected_build_and_uses_its_ipa(self):
        expo = {"ios": {"bundleIdentifier": "com.example.app"}, "extra": {"eas": {"projectId": "p"}}}
        build = dict(id=str(uuid4()), app={"id": "p"}, platform="IOS", status="FINISHED",
                     distribution="STORE", isForIosSimulator=False, sdkVersion="55.0.0",
                     artifacts={"buildUrl": "https://example.org/artifact.ipa"})

        def download(command, *, stdout):
            self.assertEqual(command[-1], build["artifacts"]["buildUrl"])
            stdout.write(self.ipa(dict(self.info, DTSDKName="iphoneos26.2")).getvalue())
            return subprocess.CompletedProcess(command, 0)

        with patch("verify_ios_ipa.eas", return_value=build) as cli, \
                patch("verify_ios_ipa.subprocess.run", side_effect=download) as curl:
            with self.assertRaisesRegex(ValueError, "iphoneos26.2"):
                verify_target("--id", build["id"], expo)
            cli.assert_called_once_with("build:view", build["id"])
            with self.assertRaisesRegex(ValueError, "EAS project"):
                verify_target("--id", str(uuid4()), expo)
            self.assertEqual(curl.call_count, 1)
