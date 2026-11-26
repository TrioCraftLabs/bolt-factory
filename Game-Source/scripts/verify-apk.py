#!/usr/bin/env python3
"""Verify the debug APK produced from this checkout, using Android SDK tools."""
import argparse
import hashlib
import json
import os
import pathlib
import re
import subprocess
import zipfile

ROOT = pathlib.Path(__file__).resolve().parents[1]


def sha(data):
    return hashlib.sha256(data).hexdigest()


def metadata(text):
    p = re.search(r"^package: name='([^']+)' versionCode='([^']+)' versionName='([^']+)'", text, re.M)
    minimum = re.search(r"^sdkVersion:'(\d+)'", text, re.M)
    target = re.search(r"^targetSdkVersion:'(\d+)'", text, re.M)
    if not (p and minimum and target):
        raise ValueError('Missing APK metadata')
    return dict(
        package=p[1],
        versionCode=int(p[2]),
        versionName=p[3],
        minSdk=int(minimum[1]),
        targetSdk=int(target[1]),
    )


def verify_assets(apk, web):
    with zipfile.ZipFile(apk) as z:
        if z.testzip() is not None:
            raise ValueError('Corrupt APK entry')
        if 'AndroidManifest.xml' not in z.namelist():
            raise ValueError('Missing AndroidManifest.xml')
        files = [p for p in web.rglob('*') if p.is_file()]
        if not files:
            raise ValueError('Empty web build')
        for f in files:
            member = 'assets/public/' + f.relative_to(web).as_posix()
            if sha(z.read(member)) != sha(f.read_bytes()):
                raise ValueError('APK asset differs: ' + member)
        return len(files)


def main():
    a = argparse.ArgumentParser()
    a.add_argument('apk', type=pathlib.Path)
    a.add_argument('--out', type=pathlib.Path, default=ROOT / 'qa-output')
    args = a.parse_args()

    sdk = os.environ.get('ANDROID_HOME') or os.environ.get('ANDROID_SDK_ROOT')
    if not sdk:
        raise SystemExit('Set ANDROID_HOME to your installed SDK')
    tools = pathlib.Path(sdk) / 'build-tools' / '36.0.0'

    def run(tool, *arguments):
        suffix = '.bat' if os.name == 'nt' and tool == 'apksigner' else '.exe' if os.name == 'nt' else ''
        executable = tools / (tool + suffix)
        return subprocess.check_output(
            [str(executable), *map(str, arguments)],
            text=True,
            stderr=subprocess.STDOUT,
        )

    args.out.mkdir(parents=True, exist_ok=True)
    badging = run('aapt', 'dump', 'badging', args.apk)
    (args.out / 'apk-badging.txt').write_text(badging)
    sig = run('apksigner', 'verify', '--verbose', '--print-certs', args.apk)
    (args.out / 'apk-signature.txt').write_text(sig)

    data = metadata(badging)
    pkg = json.loads((ROOT / 'package.json').read_text())
    cap = json.loads((ROOT / 'capacitor.config.json').read_text())
    v = list(map(int, pkg['version'].split('.')))
    expected = dict(
        package=cap['appId'],
        versionCode=v[0] * 10000 + v[1] * 100 + v[2],
        versionName=pkg['version'],
        minSdk=24,
        targetSdk=36,
    )
    if data != expected:
        raise ValueError(f'APK metadata mismatch: {data} != {expected}')
    if 'application-debuggable' not in badging:
        raise ValueError('Expected debug APK')

    data.update(
        assetFilesVerified=verify_assets(args.apk, ROOT / 'www'),
        sha256=sha(args.apk.read_bytes()),
        bytes=args.apk.stat().st_size,
        signatureVerified=True,
        debug=True,
    )
    (args.out / 'apk-verification.json').write_text(json.dumps(data, indent=2) + '\n')
    print(json.dumps(data, indent=2))


if __name__ == '__main__':
    main()
