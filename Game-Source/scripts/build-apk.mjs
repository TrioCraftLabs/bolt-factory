import { chmodSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  assertAndroidSdk,
  assertJava21,
  configureLocalGradleWrapper,
  runCommand,
} from './android-helpers.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const androidDir = path.join(root, 'android');
const win = process.platform === 'win32';
const wrapper = path.join(androidDir, win ? 'gradlew.bat' : 'gradlew');

if (!existsSync(wrapper)) {
  console.error('Android project is not initialized. Run "npm run android:init" first.');
  process.exit(1);
}

assertJava21();
assertAndroidSdk();
configureLocalGradleWrapper(root);

if (!win) {
  chmodSync(wrapper, 0o755);
}

runCommand(win ? 'gradlew.bat' : './gradlew', ['assembleDebug'], { cwd: androidDir });

const apkPath = path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
if (!existsSync(apkPath) || statSync(apkPath).size === 0) {
  console.error(`Expected debug APK was not generated at ${apkPath}`);
  process.exit(1);
}

const sizeMb = (statSync(apkPath).size / (1024 * 1024)).toFixed(2);
console.log(`\nDebug APK verified: ${apkPath} (${statSync(apkPath).size} bytes / ${sizeMb} MB)`);
