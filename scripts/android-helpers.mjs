import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const LOCAL_GRADLE_ZIP = 'D:\\GameStudio\\Gradle\\Distributions\\gradle-8.14.3-bin.zip';
export const LOCAL_GRADLE_SHA256 =
  'bd71102213493060956ec229d946beee57158dbd89d0e62b91bca0fa2c5f3531';

export function runCommand(cmd, args = [], options = {}) {
  const win = process.platform === 'win32';
  const isNode = cmd === process.execPath;
  const result = spawnSync(cmd, args, {
    stdio: 'inherit',
    ...options,
    shell: isNode ? false : options.shell ?? win,
  });

  if (result.error) {
    console.error(`Failed to execute "${cmd}": ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

export function assertJava21() {
  const win = process.platform === 'win32';
  const javaHome = process.env.JAVA_HOME;
  const javaBin = javaHome
    ? path.join(javaHome, 'bin', win ? 'java.exe' : 'java')
    : 'java';

  if (javaHome && !existsSync(javaBin)) {
    console.error(`JAVA_HOME is set to "${javaHome}", but "${javaBin}" was not found.`);
    console.error('Set JAVA_HOME to D:\\GameStudio\\JDK21 before building.');
    process.exit(1);
  }

  const probe = spawnSync(javaBin, ['-version'], { encoding: 'utf8', shell: false });
  if (probe.error || probe.status !== 0) {
    console.error('Java 21 is required but could not be executed.');
    console.error('Set JAVA_HOME=D:\\GameStudio\\JDK21 and add %JAVA_HOME%\\bin to PATH.');
    process.exit(1);
  }

  const output = `${probe.stdout || ''}\n${probe.stderr || ''}`;
  const match = /version\s+"(\d+)/.exec(output);
  const major = match ? Number(match[1]) : NaN;
  if (major !== 21) {
    console.error(`Incompatible Java version detected (found Java ${Number.isNaN(major) ? 'unknown' : major}; Java 21 is required for Gradle 8.14.3).`);
    console.error('Set JAVA_HOME=D:\\GameStudio\\JDK21 and prepend %JAVA_HOME%\\bin to PATH.');
    process.exit(1);
  }
}

export function assertAndroidSdk() {
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (!sdk || !existsSync(sdk)) {
    console.error('Android SDK was not found. Set ANDROID_HOME=D:\\GameStudio\\AndroidSDK.');
    process.exit(1);
  }
  const hasPlatform =
    existsSync(path.join(sdk, 'platforms', 'android-36')) ||
    existsSync(path.join(sdk, 'platforms', 'android-37'));
  if (!hasPlatform) {
    console.error(`Android SDK platform 36 or 37 not found under "${sdk}\\platforms".`);
    process.exit(1);
  }
}

export function configureLocalGradleWrapper(projectRoot) {
  const wrapperPath = path.join(projectRoot, 'android', 'gradle', 'wrapper', 'gradle-wrapper.properties');
  if (!existsSync(wrapperPath)) {
    return false;
  }

  if (process.platform !== 'win32' || !existsSync(LOCAL_GRADLE_ZIP)) {
    return false;
  }

  const actualSha = createHash('sha256').update(readFileSync(LOCAL_GRADLE_ZIP)).digest('hex');
  if (actualSha !== LOCAL_GRADLE_SHA256) {
    console.error(`Local Gradle distribution checksum mismatch at ${LOCAL_GRADLE_ZIP}.`);
    console.error(`Expected ${LOCAL_GRADLE_SHA256}, got ${actualSha}.`);
    process.exit(1);
  }

  const content = [
    'distributionBase=GRADLE_USER_HOME',
    'distributionPath=wrapper/dists',
    'distributionUrl=file:///D:/GameStudio/Gradle/Distributions/gradle-8.14.3-bin.zip',
    'networkTimeout=120000',
    'validateDistributionUrl=true',
    'zipStoreBase=GRADLE_USER_HOME',
    'zipStorePath=wrapper/dists',
    `distributionSha256Sum=${LOCAL_GRADLE_SHA256}`,
    '',
  ].join('\n');

  writeFileSync(wrapperPath, content, 'utf8');
  return true;
}
