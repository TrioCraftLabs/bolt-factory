import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const win = process.platform === 'win32';

function run(cmd, args) {
  const r = spawnSync(cmd, args, {
    stdio: 'inherit',
    shell: win && cmd !== process.execPath,
  });
  if (r.status !== 0) {
    process.exit(r.status || 1);
  }
}

run('npm', ['run', 'build']);
if (!existsSync('android/app/src/main/AndroidManifest.xml')) {
  run('npx', ['cap', 'add', 'android']);
}
run(process.execPath, ['scripts/configure-android.mjs']);
run('npx', [
  '@capacitor/assets',
  'generate',
  '--android',
  '--assetPath',
  'resources',
  '--iconBackgroundColor',
  '#1c232c',
  '--splashBackgroundColor',
  '#1c232c',
]);
run('npx', ['cap', 'sync', 'android']);
