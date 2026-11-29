import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  assertAndroidSdk,
  configureLocalGradleWrapper,
  runCommand,
} from './android-helpers.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

for (const required of ['package.json', 'capacitor.config.json', 'resources', 'node_modules']) {
  if (!existsSync(path.join(root, required))) {
    console.error(`Missing required path "${required}" in ${root}. Run npm install first.`);
    process.exit(1);
  }
}

assertAndroidSdk();

// Build the offline web game.
runCommand('npm', ['run', 'build'], { cwd: root });

// Initialize Android only if it does not already exist.
if (!existsSync(path.join(root, 'android', 'app', 'src', 'main', 'AndroidManifest.xml'))) {
  runCommand('npx', ['cap', 'add', 'android'], { cwd: root });
}

// Configure the local Gradle 8.14.3 distribution if available on Windows.
configureLocalGradleWrapper(root);

// Configure Android manifest, orientation, AdMob ID, version, and native save bridge.
runCommand(process.execPath, [path.join(root, 'scripts', 'configure-android.mjs')], { cwd: root });

// Generate game-specific launcher icons and splash screens.
runCommand(
  'npx',
  [
    '@capacitor/assets',
    'generate',
    '--android',
    '--assetPath',
    'resources',
    '--iconBackgroundColor',
    '#1c232c',
    '--splashBackgroundColor',
    '#1c232c',
  ],
  { cwd: root }
);

// Synchronize web assets and native plugins.
runCommand('npx', ['cap', 'sync', 'android'], { cwd: root });

console.log('\nBolt Factory Android initialization completed successfully.');
