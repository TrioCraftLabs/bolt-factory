import { chmodSync, existsSync, readFileSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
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

const buildGradlePath = path.join(androidDir, 'app', 'build.gradle');
const buildGradle = existsSync(buildGradlePath) ? readFileSync(buildGradlePath, 'utf8') : '';
const keystorePropsPath = path.join(androidDir, 'keystore.properties');
const hasSigningConfig =
  /\bsigningConfigs\s*\{[\s\S]*\brelease\s*\{/.test(buildGradle) &&
  /\bsigningConfig\s+signingConfigs\.release\b/.test(buildGradle);

if (!hasSigningConfig || !existsSync(keystorePropsPath)) {
  console.error('Release signing is not configured in android/app/build.gradle and android/keystore.properties.');
  console.error('To build a signed AAB safely without storing passwords in source:');
  console.error('  Option A: Run "npm run android:open" and use Android Studio > Build > Generate Signed Bundle / APK...');
  console.error('            with your upload keystore stored in D:\\GameStudio\\Keystore\\.');
  console.error('  Option B: Configure android/keystore.properties (gitignored) and signingConfigs.release in android/app/build.gradle,');
  console.error('            or build in Android Studio and save output to D:\\GameStudio\\AAB\\.');
  process.exit(1);
}

if (!win) {
  chmodSync(wrapper, 0o755);
}

runCommand(win ? 'gradlew.bat' : './gradlew', ['bundleRelease'], { cwd: androidDir });

const aabPath = path.join(androidDir, 'app', 'build', 'outputs', 'bundle', 'release', 'app-release.aab');
if (!existsSync(aabPath) || statSync(aabPath).size === 0) {
  console.error(`Expected release AAB was not generated at ${aabPath}`);
  process.exit(1);
}

const jarsignerBin = process.env.JAVA_HOME
  ? path.join(process.env.JAVA_HOME, 'bin', win ? 'jarsigner.exe' : 'jarsigner')
  : 'jarsigner';
const verify = spawnSync(jarsignerBin, ['-verify', aabPath], { encoding: 'utf8', shell: false });
if (verify.status !== 0 || !/jar verified/i.test(verify.stdout || '')) {
  console.error('Generated AAB did not pass jarsigner verification (unsigned bundles are not accepted as release builds).');
  if (verify.stdout) console.error(verify.stdout.trim());
  if (verify.stderr) console.error(verify.stderr.trim());
  process.exit(1);
}

console.log(`\nSigned release AAB verified: ${aabPath} (${statSync(aabPath).size} bytes)`);
