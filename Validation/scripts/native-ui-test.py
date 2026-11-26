from pathlib import Path
import json
from playwright.sync_api import sync_playwright

validation_dir = Path(__file__).resolve().parents[1]
h = (
    validation_dir.parent / 'Playable-Web' / 'Bolt-Factory-v2.2-Playable.html'
).read_text(encoding='utf-8')
h = h.replace('(()=>{const mods={};', '(async()=>{const mods={};', 1).replace(
    'mods["src/ui/controller.js"]=(()=>{',
    'await mods["src/systems/save-store.js"].gameStorage.initialize(mods["src/systems/save-validation.js"].normalizeSaveEntries);\nmods["src/ui/controller.js"]=(()=>{',
    1,
)

k = 'bolt-factory-prototype-v1'
entries = {
    k: json.dumps({'clears': {'0': 700}, 'best': 700, 'guestId': 'BF-' + '1A' * 16}),
    k + '-run': None,
    k + '-editor': None,
}
snapshot = json.dumps(
    {'format': 'bolt-factory-device-save', 'version': 1, 'revision': 8, 'entries': entries}
)

with sync_playwright() as pw:
    b = pw.chromium.launch(
        executable_path='/usr/bin/chromium',
        headless=True,
        args=['--no-sandbox', '--disable-dev-shm-usage'],
    )
    page = b.new_page(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.evaluate(
        """snap => {
            const m = new Map();
            Object.defineProperty(window, 'localStorage', {
                value: {
                    getItem: k => m.get(k) ?? null,
                    setItem: (k, v) => m.set(k, String(v)),
                    removeItem: k => m.delete(k)
                }
            });
            window.snapshot = snap;
            window.Capacitor = {
                isNativePlatform: () => true,
                getPlatform: () => 'android',
                Plugins: {
                    BoltSave: {
                        loadSave: async () => ({ snapshot: window.snapshot, sameDevice: false, deviceScoped: true }),
                        writeSave: async ({ snapshot }) => { window.snapshot = snapshot; return { deviceScoped: true }; }
                    }
                }
            };
        }""",
        snapshot,
    )
    page.set_content(h)
    page.wait_for_selector('#menu.active', timeout=10000)
    page.locator('#profileBtn').click()
    assert page.locator('#guestBest').inner_text() == '700'
    assert page.locator('#guestId').inner_text() == 'BF-' + '1A' * 16
    page.get_by_text('Saved automatically on this Android device.', exact=False).wait_for()
    assert (
        json.loads(json.loads(page.evaluate('window.snapshot'))['entries'][k])['guestId']
        == 'BF-' + '1A' * 16
    )
    assert not errors, errors
    print(
        'Simulated Android replacement-device snapshot, same guest ID, progress and native save status: PASS; zero JS errors.'
    )
    b.close()
