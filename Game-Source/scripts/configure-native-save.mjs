import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Install the app-local Java bridge and explicit backup allowlist after cap add.
export async function configureNativeSave(root = fileURLToPath(new URL('../', import.meta.url))) {
  const cap = JSON.parse(await readFile(path.join(root, 'capacitor.config.json'), 'utf8'));
  const appId = cap.appId;
  if (!/^[A-Za-z_][\w]*(?:\.[A-Za-z_][\w]*)+$/.test(appId)) {
    throw Error('Invalid appId');
  }

  const base = path.join(root, 'android/app/src/main');
  const javaDir = path.join(base, 'java', ...appId.split('.'));
  const xmlDir = path.join(base, 'res/xml');
  await mkdir(javaDir, { recursive: true });
  await mkdir(xmlDir, { recursive: true });

  const java = (
    await readFile(path.join(root, 'native/android/java/BoltSavePlugin.java'), 'utf8')
  ).replace(/^package [^;]+;/m, `package ${appId};`);
  await writeFile(path.join(javaDir, 'BoltSavePlugin.java'), java);

  for (const name of ['bolt_backup_rules.xml', 'bolt_data_extraction_rules.xml']) {
    await copyFile(path.join(root, 'native/android/xml', name), path.join(xmlDir, name));
  }

  const activity = path.join(javaDir, 'MainActivity.java');
  let main = await readFile(activity, 'utf8');
  if (!main.includes('registerPlugin(BoltSavePlugin.class)')) {
    // Retain existing activity customization; insert registration before BridgeActivity creates its bridge.
    if (/super\.onCreate\s*\(/.test(main)) {
      main = main.replace(
        /super\.onCreate\s*\(/,
        'registerPlugin(BoltSavePlugin.class);\n        super.onCreate('
      );
    } else if (/class\s+MainActivity\s+extends\s+BridgeActivity\s*\{/.test(main)) {
      main = main.replace(
        /(class\s+MainActivity\s+extends\s+BridgeActivity\s*\{)/,
        '$1\n    @Override\n    public void onCreate(android.os.Bundle savedInstanceState) {\n        registerPlugin(BoltSavePlugin.class);\n        super.onCreate(savedInstanceState);\n    }\n'
      );
    } else {
      throw Error('Unexpected MainActivity; register BoltSavePlugin before super.onCreate manually');
    }
    await writeFile(activity, main);
  }

  const manifest = path.join(base, 'AndroidManifest.xml');
  let xml = await readFile(manifest, 'utf8');
  if (!/<application\b[^>]*>/.test(xml)) {
    throw Error('Missing application tag');
  }
  xml = xml.replace(/<application\b[^>]*>/, (tag) => {
    for (const name of ['allowBackup', 'fullBackupContent', 'dataExtractionRules']) {
      tag = tag.replace(new RegExp(`\\s+android:${name}\\s*=\\s*["'][^"']*["']`, 'g'), '');
    }
    return tag.replace(
      /(\s*\/?>)$/,
      ' android:allowBackup="true" android:fullBackupContent="@xml/bolt_backup_rules" android:dataExtractionRules="@xml/bolt_data_extraction_rules"$1'
    );
  });
  await writeFile(manifest, xml);
}
