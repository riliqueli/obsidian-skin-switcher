import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { STRINGS, detectLocale, createTranslator } = require(path.join(root, 'src', 'i18n.js'));

test('i18n dictionaries have full en/zh parity, cover all 6 skins, and respect non-Chinese Obsidian locale', () => {
  const enKeys = Object.keys(STRINGS.en).sort();
  const zhKeys = Object.keys(STRINGS.zh).sort();
  assert.deepEqual(zhKeys, enKeys);

  const tEn = createTranslator(() => 'en');
  const tZh = createTranslator(() => 'zh');
  for (const skin of ['glass', 'hype', 'swiss', 'kanso', 'noise', 'aether']) {
    assert.ok(tEn(`skin_${skin}_label`).length > 0);
    assert.ok(tZh(`skin_${skin}_label`).length > 0);
    assert.ok(tEn(`skin_${skin}_short`).length > 0);
    assert.ok(tZh(`skin_${skin}_short`).length > 0);
  }
  assert.equal(detectLocale('en'), 'en');
  assert.equal(detectLocale('zh'), 'zh');

  const origWin = global.window;
  global.window = { localStorage: { getItem: (k) => (k === 'language' ? 'fr' : null) } };
  try {
    assert.equal(detectLocale('auto'), 'en');
  } finally {
    global.window = origWin;
  }
});

test('manifest.json and versions.json follow Obsidian community plugin rules', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
  const versions = JSON.parse(fs.readFileSync(path.join(root, 'versions.json'), 'utf8'));
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.match(manifest.id, /^[a-z0-9-]+$/);
  assert.ok(!manifest.id.includes('obsidian'));
  assert.ok(!manifest.id.endsWith('plugin'));
  assert.match(manifest.name, /^[\x20-\x7E]+$/);
  assert.ok(manifest.description.length <= 250);
  assert.ok(manifest.description.endsWith('.'));
  assert.equal(manifest.version, pkg.version);
  assert.equal(versions[manifest.version], manifest.minAppVersion);
});

test('source, CSS & built bundle pass Obsidian security, scoping, and privacy compliance checks', () => {
  const files = ['src/i18n.js', 'src/main.js', 'styles.css', 'main.js'].map((rel) => ({
    rel,
    content: fs.readFileSync(path.join(root, rel), 'utf8'),
  }));
  for (const { rel, content } of files) {
    assert.ok(!/\b(innerHTML|outerHTML|insertAdjacentHTML)\b/.test(content), `Forbidden raw HTML injection in ${rel}`);
    assert.ok(!/\bglobalThis\b/.test(content), `Forbidden globalThis in ${rel}`);
    assert.ok(!/[A-Za-z]:\\Users\\|\/Users\/|\.backup-|\blayoutDump\b|\bselfTest\b/.test(content), `Hardcoded local path or debug command in ${rel}`);
  }
  const mainSrc = files.find((f) => f.rel === 'src/main.js').content;
  assert.ok(!/createEl\(['"]h[1-6]['"]/.test(mainSrc), 'Use Setting.setHeading() or modal titleEl instead of raw heading elements');
  assert.ok(!/headingGeneral/.test(mainSrc), 'Avoid top-level General heading in SettingsTab');

  const css = files.find((f) => f.rel === 'styles.css').content;
  assert.ok(!/^\.dataview\b/m.test(css), 'Dataview CSS must be scoped to active skin classes');
  assert.ok(!/obsidian-banner/.test(css), 'Third-party banner plugin CSS overrides must not be shipped');
  assert.ok(!/body\.hype-repattern\b/.test(css), 'hype-repattern selector must be scoped to body.skin-hype.hype-repattern');
  assert.ok(!/animation:\s*hype-repattern[^;]*\b(both|forwards)\b/.test(css), 'hype-repattern animation must not persist opacity: 1 via forwards/both fill-mode');
});

test('every palette defined in src/main.js has matching en/zh translation keys', () => {
  const mainSrc = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
  const expected = [
    ['glass', ['mist', 'aurora', 'sunset', 'sakura', 'ocean', 'graphite', 'neonrain', 'midnight', 'hearth']],
    ['hype', ['acid', 'bubble', 'cyber', 'hazard', 'soda', 'vapor', 'kiwi', 'tokyo']],
    ['swiss', ['red', 'cobalt', 'ochre', 'green', 'orange', 'mono', 'klein', 'bauhaus', 'magenta']],
    ['kanso', ['su', 'kiri', 'koke', 'sakura', 'fuji', 'sumi', 'kintsugi', 'ai', 'kaki']],
    ['noise', ['cart', 'dmg', 'sky', 'neon', 'amber', 'grape', 'lava', 'ice', 'hall']],
    ['aether', ['dawn', 'azure', 'amethyst', 'rose', 'jade', 'vesper', 'stained', 'incense', 'nocturne']],
  ];
  for (const [skin, ids] of expected) {
    for (const id of ids) {
      const key = `pal_${skin}_${id}`;
      assert.ok(STRINGS.en[key], `Missing en translation for ${key}`);
      assert.ok(STRINGS.zh[key], `Missing zh translation for ${key}`);
      assert.ok(mainSrc.includes(`'${id}'`), `Palette id '${id}' missing in src/main.js`);
    }
  }
});

test('built main.js preserves openFile errors, restores forcedDark, and refreshes Swiss artColors', async () => {
  const Module = require('node:module');
  const origLoad = Module._load;
  const obsidianMock = {
    Plugin: class Plugin { constructor(app, manifest) { this.app = app; this.manifest = manifest; } },
    Menu: class Menu {},
    Notice: class Notice {},
    MarkdownView: class MarkdownView {},
    Modal: class Modal {},
    Setting: class Setting {},
    PluginSettingTab: class PluginSettingTab {},
    Platform: { isMobile: false },
    WorkspaceLeaf: class WorkspaceLeaf {},
    setIcon: () => {},
  };
  Module._load = function (req) {
    if (req === 'obsidian') return obsidianMock;
    return origLoad.apply(this, arguments);
  };
  const origDoc = global.document;
  let darkMode = false;
  const themeHistory = [];
  const makeBody = () => {
    const classes = new Set();
    return {
      classList: {
        contains: (c) => (c === 'theme-dark' ? darkMode : classes.has(c)),
        remove: (...names) => names.forEach((n) => classes.delete(n)),
        add: (...names) => names.forEach((n) => classes.add(n)),
        toggle: (n, force) => {
          if (force === undefined) {
            if (classes.has(n)) classes.delete(n); else classes.add(n);
          } else if (force) classes.add(n);
          else classes.delete(n);
        },
      },
      style: { setProperty: () => {}, removeProperty: () => {} },
      dataset: {},
      querySelectorAll: () => [],
    };
  };
  global.document = {
    body: makeBody(),
    documentElement: { dataset: {} },
    querySelectorAll: () => [],
    startViewTransition: (cb) => {
      const p = Promise.resolve().then(cb);
      return {
        ready: Promise.resolve(),
        finished: p.catch(() => {}),
        updateCallbackDone: p,
      };
    },
  };

  try {
    const bundlePath = path.join(root, 'main.js');
    delete require.cache[bundlePath];
    const SkinSwitcher = require(bundlePath);
    const mockApp = {
      changeTheme: (mode) => {
        themeHistory.push(mode);
        darkMode = mode === 'obsidian';
      },
      workspace: { iterateAllLeaves: () => {} },
    };
    const plugin = new SkinSwitcher(mockApp, { version: '1.0.0' });
    plugin.settings = { skin: 'glass', palette: { glass: 'mist', swiss: 'red' }, custom: {}, module: { on: true, min: false }, forcedDark: false };
    plugin.saveData = async () => {};
    plugin.bodies = () => [global.document.body];
    plugin.lastDown = { x: 100, y: 100, t: Date.now() };
    plugin.lastNoteFx = {};
    plugin.noteToken = 0;
    plugin.debouncers = [];
    plugin.pendingTimers = new Set();
    plugin.unpatchOpenFile = () => {};
    plugin.disposeAmbient = () => {};
    plugin.restoreTheme = () => {};

    // 1. All 6 skins resolve palettes & custom fields
    for (const skin of ['glass', 'hype', 'swiss', 'kanso', 'noise', 'aether']) {
      const pal = plugin.paletteOf(skin);
      assert.ok(pal && pal.id);
      const fields = plugin.customFields(skin);
      assert.ok(fields && Object.keys(fields).length >= 3);
    }

    // 2. Selecting dark Glass preset enables dark mode; setCustom & unload restore it cleanly
    await plugin.setPalette('neonrain');
    assert.equal(darkMode, true);
    assert.equal(plugin.settings.forcedDark, true);
    await plugin.setCustom('glass', { accent: '#123456', c1: '#111111', c2: '#222222', c3: '#333333', c4: '#444444' });
    assert.equal(darkMode, false);
    assert.equal(plugin.settings.forcedDark, false);

    await plugin.setPalette('midnight');
    assert.equal(darkMode, true);
    plugin.onunload();
    assert.equal(darkMode, false);
    assert.equal(plugin.settings.forcedDark, false);

    // 3. Swiss Grid applyPalette refreshes artColors immediately
    plugin.settings.skin = 'swiss';
    plugin.settings.palette.swiss = 'cobalt';
    plugin.applyPalette();
    assert.equal(plugin.artColors.ac, '#1f45c8');

    // 3b. Leaving Neo Pop clears transient hype-repattern class so Kanso sidebar opacity stays intact
    global.document.body.classList.add('hype-repattern');
    plugin.settings.skin = 'kanso';
    plugin.syncBody();
    assert.equal(global.document.body.classList.contains('hype-repattern'), false);
    assert.equal(global.document.body.classList.contains('skin-kanso'), true);

    // 4. noteTransition preserves openFile rejections instead of swallowing them
    const fakeHost = {
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
      style: { setProperty: () => {}, removeProperty: () => {} },
    };
    const fakeLeaf = { containerEl: { closest: () => fakeHost } };
    await assert.rejects(
      () => plugin.noteTransition(fakeLeaf, async () => { throw new Error('ENOENT note'); }),
      /ENOENT note/
    );
  } finally {
    Module._load = origLoad;
    global.document = origDoc;
  }
});
