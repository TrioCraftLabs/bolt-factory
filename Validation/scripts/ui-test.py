from pathlib import Path
import json
import re
from playwright.sync_api import sync_playwright

validation_dir = Path(__file__).resolve().parents[1]
evidence_dir = validation_dir / 'evidence'
evidence_dir.mkdir(parents=True, exist_ok=True)
html = (
    validation_dir.parent / 'Playable-Web' / 'Bolt-Factory-v2.2-Playable.html'
).read_text(encoding='utf-8')
key = 'bolt-factory-prototype-v1'

with sync_playwright() as p:
    b = p.chromium.launch(
        executable_path='/usr/bin/chromium',
        headless=True,
        args=['--no-sandbox', '--disable-dev-shm-usage'],
    )
    errors = []

    def open_page(data):
        page = b.new_page(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.evaluate(
            """data => {
                const m = new Map(Object.entries(data));
                Object.defineProperty(window, 'localStorage', {
                    value: {
                        getItem: k => m.get(k) ?? null,
                        setItem: (k, v) => m.set(k, String(v)),
                        removeItem: k => m.delete(k)
                    }
                });
                window.saved = m;
            }""",
            data,
        )
        page.set_content(html)
        page.wait_for_selector('#menu.active', timeout=10000)
        return page

    page = open_page(
        {
            key: json.dumps(
                {
                    'clears': {'0': 500},
                    'ratings': {'0': 3},
                    'lowEffects': True,
                    'largeText': True,
                    'highContrast': True,
                }
            )
        }
    )
    page.locator('#profileBtn').click()
    guest_id = page.locator('#guestId').inner_text()
    assert re.fullmatch(r'BF-[0-9A-F]{32}', guest_id)
    assert page.locator('#guestBest').inner_text() == '500'
    assert page.locator('#guestClears').inner_text() == '1 / 100'
    assert page.locator('#guestStars').inner_text() == '3'
    page.screenshot(path=str(evidence_dir / 'profile-v2.2.png'))

    page.get_by_role('button', name='Back to factory').click()
    page.locator('#settingsBtn').click()
    assert page.get_by_text('High-contrast bolt symbols', exact=True).is_visible()
    for label in [
        'Performance mode',
        'Larger text',
        'Save backup & restore',
        'Export save (.json)',
        'Import save (.json)',
    ]:
        assert page.get_by_text(label, exact=True).count() == 0

    page.screenshot(path=str(evidence_dir / 'settings-v2.2.png'))
    page.get_by_role('button', name='Done', exact=True).click()
    page.locator('#playBtn').click()
    page.wait_for_selector('#game.active')
    page.locator('#board .screw.exposed').first.tap()
    page.wait_for_timeout(1500)
    data = page.evaluate('Object.fromEntries(window.saved)')
    assert json.loads(data[key + '-run'])['actions']
    page.close()

    page = open_page(data)
    page.locator('#profileBtn').click()
    assert page.locator('#guestId').inner_text() == guest_id
    page.get_by_role('button', name='Back to factory').click()
    assert 'Continue level 2' in page.locator('#playBtn').inner_text()
    page.locator('#playBtn').click()
    page.wait_for_selector('#game.active')
    assert json.loads(page.evaluate('(k) => localStorage.getItem(k)', key + '-run'))['actions']
    page.close()

    page = open_page({})
    page.locator('#profileBtn').click()
    assert page.locator('#guestId').inner_text() != guest_id
    assert page.locator('#guestBest').inner_text() == '0'
    assert not errors, errors
    print(
        'Browser guest creation, legacy progress, statistics, removed settings, touch, save persistence and active-order resume: PASS; zero JS errors.'
    )
    b.close()
