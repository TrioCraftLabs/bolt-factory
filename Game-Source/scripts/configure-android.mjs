import { configureNativeSave } from './configure-native-save.mjs';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { AD_CONFIG, validConfig } from '../src/platform/ad-config.js';

const root = new URL('../', import.meta.url);
if (!validConfig(AD_CONFIG)) {
  throw Error('Invalid AdMob configuration; see docs/guides/ANDROID-RELEASE.md');
}

const pkg = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
const manifest = new URL('android/app/src/main/AndroidManifest.xml', root);
let xml = await readFile(manifest, 'utf8');

const id = AD_CONFIG.mode === 'off' ? 'ca-app-pub-3940256099942544~3347511713' : AD_CONFIG.appId;
xml = xml.replace(
  /<meta-data\b(?=[^>]*android:name\s*=\s*["']com\.google\.android\.gms\.ads\.APPLICATION_ID["'])[^>]*(?:\/>|>\s*<\/meta-data>)/g,
  ''
);
if (!/<application\b[^>]*>/.test(xml)) {
  throw Error('Missing application element');
}
xml = xml.replace(
  /<application\b[^>]*>/,
  (tag) =>
    tag +
    '\n        <meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="' +
    id +
    '" />'
);
xml = xml.replace(/<activity\b[^>]*>/, (tag) =>
  tag.includes('android:screenOrientation=')
    ? tag.replace(/android:screenOrientation="[^"]*"/, 'android:screenOrientation="portrait"')
    : tag.replace(/(\s*\/?>)$/, ' android:screenOrientation="portrait"$1')
);

for (const permission of ['INTERNET', 'VIBRATE']) {
  if (!xml.includes('android.permission.' + permission)) {
    xml = xml.replace(
      '</manifest>',
      `    <uses-permission android:name="android.permission.${permission}" />\n</manifest>`
    );
  }
}
await writeFile(manifest, xml);

const gradle = new URL('android/app/build.gradle', root);
let g = await readFile(gradle, 'utf8');
const [major, minor, patch] = pkg.version.split('.').map(Number);
const code = major * 10000 + minor * 100 + patch;
if (!/\bversionCode\s+\d+/.test(g) || !/\bversionName\s+["'][^"']+["']/.test(g)) {
  throw Error('Unexpected Gradle template');
}
g = g
  .replace(/\bversionCode\s+\d+/, `versionCode ${code}`)
  .replace(/\bversionName\s+["'][^"']+["']/, `versionName "${pkg.version}"`);
await writeFile(gradle, g);

const mipmapAny = new URL('android/app/src/main/res/mipmap-anydpi-v26/', root);
if (!existsSync(mipmapAny)) await mkdir(mipmapAny, { recursive: true });
const adaptiveXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@drawable/ic_launcher_monochrome" />
</adaptive-icon>
`;
await writeFile(new URL('ic_launcher.xml', mipmapAny), adaptiveXml);
await writeFile(new URL('ic_launcher_round.xml', mipmapAny), adaptiveXml);

await configureNativeSave();
console.log('Android manifest, adaptive icons, and version configured:', pkg.version, code, AD_CONFIG.mode);
