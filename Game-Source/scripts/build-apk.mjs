import { spawnSync } from 'node:child_process';
import { chmodSync } from 'node:fs';

const win = process.platform === 'win32';
if (!win) {
  chmodSync('android/gradlew', 0o755);
}

const r = spawnSync(win ? 'gradlew.bat' : './gradlew', ['assembleDebug'], {
  cwd: 'android',
  stdio: 'inherit',
  shell: win,
});
process.exit(r.status ?? 1);
