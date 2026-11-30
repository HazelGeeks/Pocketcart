import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch
from uuid import uuid4

from testflight_build import artifact_id, find_run_build, prepare, verified_build


class PushCheckTests(unittest.TestCase):
    def gate(self, *responses):
        import json
        with tempfile.TemporaryDirectory() as scratch:
            root = Path(scratch)
            for i, response in enumerate(responses, 1):
                runs = [] if response is None else [response]
                (root / f"run{i}").write_text(json.dumps({"workflow_runs": runs}))
            gh = root / "gh"
            gh.write_text('#!/bin/sh\nset -eu\nn=$(cat "$TMP_GATE/count")\ncat "$TMP_GATE/run$n"\necho "$((n+1))" > "$TMP_GATE/count"\n')
            gh.chmod(0o755)
            sleep = root / "sleep"
            sleep.write_text("#!/bin/sh\nexit 0\n")
            sleep.chmod(0o755)
            (root / "count").write_text("1")
            output = root / "output"
            output.touch()
            env = dict(os.environ, PATH=f"{root}:{os.environ['PATH']}", TMP_GATE=scratch,
                       GITHUB_REPOSITORY="owner/repo", GITHUB_SHA="a"*40,
                       GITHUB_OUTPUT=str(output), GITHUB_STEP_SUMMARY=str(root / "summary"))
            result = subprocess.run(["bash", str(Path(__file__).with_name("testflight-ci.sh"))],
                                    env=env, capture_output=True, timeout=8)
            return result.returncode, output.read_text().strip()

    def test_only_successful_main_push_for_selected_commit_is_reused(self):
        passed = dict(event="push", head_branch="main", head_sha="a"*40,
                      status="completed", conclusion="success", html_url="https://example.org/run")
        self.assertEqual(self.gate(dict(passed, status="in_progress"), passed), (0, "reuse=true"))
        for change in [dict(conclusion="failure"), dict(conclusion="cancelled"), dict(head_branch="other"),
                       dict(head_sha="b"*40), dict(event="pull_request")]:
            with self.subTest(change=change):
                code, output = self.gate(dict(passed, **change))
                self.assertNotEqual(code, 0)
                self.assertEqual(output, "")

    def test_missing_check_requests_ci_and_api_failure_stops_release(self):
        self.assertEqual(self.gate(None, None, None, None), (0, "reuse=false"))
        code, output = self.gate()  # The fake API command fails.
        self.assertNotEqual(code, 0)
        self.assertEqual(output, "")


class IosArtifactTests(unittest.TestCase):
    def setUp(self):
        self.sha = "a"*40
        self.expo = {"version": "1.0.0", "ios": {"version": "1.0.1", "buildNumber": "26",
                     "bundleIdentifier": "com.example.app"}, "extra": {"eas": {"projectId": "project"}}}
        self.native = {"CFBundleShortVersionString": "1.0.1", "CFBundleVersion": "26"}
        self.prefix = "TestFlight owner/repo run 31 build "
        self.build = dict(id=str(uuid4()), platform="IOS", status="FINISHED", distribution="STORE",
                          isForIosSimulator=False, gitCommitHash=self.sha, appVersion="1.0.1",
                          appBuildVersion="26", appIdentifier="com.example.app", buildProfile="production-local",
                          app={"id": "project"}, artifacts={"buildUrl": "https://example.org/signed.ipa"},
                          message=self.prefix + "26")

    def test_runner_number_and_version_sources(self):
        status = {"ascAppIdentifier": "app", "testFlightBuilds": [{"buildNumber": "21"}, {"buildNumber": "28"}]}
        submit = {"ascAppId": "app"}
        with self.assertRaises(ValueError):
            prepare(status, self.expo, self.native, {"ascAppId": "other"})
        with self.assertRaises(ValueError):
            prepare(status, self.expo, dict(self.native, CFBundleVersion="4"), submit)
        self.assertEqual(prepare(status, self.expo, self.native, submit), "29")
        self.assertEqual(self.expo["ios"]["buildNumber"], self.native["CFBundleVersion"])
        self.assertEqual(prepare(dict(status, testFlightBuilds=[]), self.expo, self.native, submit), "29")

    def test_only_exact_finished_store_build_can_be_submitted(self):
        build = self.build
        self.assertEqual(artifact_id([build], self.expo, self.sha), build["id"])
        for change in [dict(status="ERRORED"), dict(platform="ANDROID"), dict(isForIosSimulator=True),
                       dict(distribution="INTERNAL"), dict(gitCommitHash="b"*40), dict(appVersion="1.0.0"),
                       dict(appBuildVersion="25"), dict(appIdentifier="other"), dict(buildProfile="preview"),
                       dict(app={"id": "other"}), dict(artifacts={"buildUrl": ""}), dict(id="latest")]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                artifact_id([dict(build, **change)], self.expo, self.sha)
        with self.assertRaises(ValueError):
            artifact_id([build, build], self.expo, self.sha)

    def test_new_build_carries_the_run_and_its_planned_number(self):
        with patch("testflight_build.eas", return_value=[self.build]) as cli:
            build_id = verified_build(self.expo, self.sha, self.build["message"], None)
            self.assertEqual(build_id, self.build["id"])
            cli.assert_called_once_with("build", "--platform", "ios", "--profile", "production-local",
                                        "--message", self.build["message"], "--wait", "--non-interactive")
        with self.assertRaises(ValueError):
            verified_build(self.expo, self.sha, self.prefix + "27", self.build)

    def test_retry_after_upload_resumes_the_original_build_across_pages(self):
        other_run = dict(self.build, message="TestFlight owner/repo run 310 build 26")
        canceled = dict(self.build, status="CANCELED")
        pages = [[other_run] * 49 + [canceled], [self.build]]
        with patch("testflight_build.eas", side_effect=pages) as cli:
            saved, number = find_run_build(self.sha, self.prefix)
            self.assertIn(self.sha, cli.call_args_list[0].args)
            self.assertEqual(cli.call_args_list[1].args[-3:], ("--offset", "50", "--non-interactive"))
            status = {"ascAppIdentifier": "app", "testFlightBuilds": [{"buildNumber": "27"}]}
            prepare(status, self.expo, self.native, {"ascAppId": "app"}, original_number=number)
            self.assertEqual(self.native["CFBundleVersion"], "26")
            self.assertEqual(verified_build(self.expo, self.sha, self.prefix + number, saved), self.build["id"])
            self.assertEqual(cli.call_count, 2)

    def test_retry_waits_for_the_existing_build_and_rejects_another_id(self):
        queued = dict(self.build, status="IN_QUEUE")
        with patch("testflight_build.time.sleep"), patch("testflight_build.eas", return_value=self.build) as cli:
            self.assertEqual(verified_build(self.expo, self.sha, self.build["message"], queued), self.build["id"])
            cli.assert_called_once_with("build:view", self.build["id"])
        with patch("testflight_build.time.sleep"), patch("testflight_build.eas", return_value=dict(self.build, id=str(uuid4()))):
            with self.assertRaises(ValueError):
                verified_build(self.expo, self.sha, self.build["message"], queued)

    def test_failed_build_can_be_replaced_but_ambiguous_retry_stops(self):
        with patch("testflight_build.eas", return_value=[dict(self.build, status="ERRORED")]):
            self.assertIsNone(find_run_build(self.sha, self.prefix))
        for records in [[self.build, self.build], [dict(self.build, message=self.prefix + "invalid")]]:
            with self.subTest(records=records), patch("testflight_build.eas", return_value=records):
                with self.assertRaises(ValueError):
                    find_run_build(self.sha, self.prefix)
