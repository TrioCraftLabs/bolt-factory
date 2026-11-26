import importlib.util
import pathlib
import tempfile
import unittest
import zipfile

root = pathlib.Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('verify', root / 'scripts/verify-apk.py')
verify = importlib.util.module_from_spec(spec)
spec.loader.exec_module(verify)


class VerifyTests(unittest.TestCase):
    def test_metadata(self):
        s = (
            "package: name='com.boltfactory.game' versionCode='20000' versionName='2.0.0'\n"
            "sdkVersion:'24'\n"
            "targetSdkVersion:'36'\n"
        )
        self.assertEqual(
            verify.metadata(s),
            dict(
                package='com.boltfactory.game',
                versionCode=20000,
                versionName='2.0.0',
                minSdk=24,
                targetSdk=36,
            ),
        )
        with self.assertRaises(ValueError):
            verify.metadata('badging incomplete')

    def test_assets(self):
        with tempfile.TemporaryDirectory() as d:
            p = pathlib.Path(d)
            web = p / 'www'
            web.mkdir()
            (web / 'index.html').write_bytes(b'hello')
            apk = p / 'fixture.apk'

            def fixture(data):
                with zipfile.ZipFile(apk, 'w') as z:
                    z.writestr('AndroidManifest.xml', b'fixture only')
                    z.writestr('assets/public/index.html', data)

            fixture(b'hello')
            self.assertEqual(verify.verify_assets(apk, web), 1)
            fixture(b'wrong')
            with self.assertRaises(ValueError):
                verify.verify_assets(apk, web)
            (web / 'missing.js').write_text('missing')
            fixture(b'hello')
            with self.assertRaises(KeyError):
                verify.verify_assets(apk, web)


if __name__ == '__main__':
    unittest.main()
