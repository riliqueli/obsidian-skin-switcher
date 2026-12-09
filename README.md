# Skin Switcher for Obsidian

**English** | [简体中文](./README.zh-CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Obsidian](https://img.shields.io/badge/Obsidian-1.4.0%2B-7c3aed.svg)](https://obsidian.md)
[![Dependencies](https://img.shields.io/badge/Runtime%20Dependencies-0-16a34a.svg)](#development)

**Skin Switcher** brings **6 distinct, graphic-designer-crafted UI skins**, **53 curated palettes**, live custom color pickers, View Transition note animations, ambient weather effects, and interactive workspace widgets directly into Obsidian — completely self-contained and non-destructive to your existing theme.

> **Companion plugin:** Pairs seamlessly with **[Art Pomodoro](https://github.com/riliqueli/obsidian-art-pomodoro)** — a Pomodoro timer whose progress dial, floating window, and synthesized Web Audio chimes automatically adapt to whichever skin is active.

---

## Six Artistic Skins

| Skin | Visual Direction | Signature Modules & Effects | Palettes |
| :--- | :--- | :--- | :---: |
| **Frosted Glass** | Frosted translucency, soft wallpaper light blobs, flat-color dark accents | Full-window **Weather FX** (Clear / Drizzle / Storm / Frost / Summer), cursor light glow, drifting ambient wallpaper | 9 (incl. 3 Dark) |
| **Neo Pop** | Bold graphic pop, high-contrast borders, dynamic dot-matrix sidebars | Draggable **ASCII Arcade** corner widget, randomized note margin stickers, emoji task-completion bursts | 8 |
| **Swiss Grid** | International Typographic Style, strict grid lines, constructivist art | **Crosshair coordinate guides**, interactive **Note Info Bar** with generative Swiss art, corner generative art canvas | 9 |
| **Kanso Paper** | Wabi-sabi Japanese washi paper textures & restrained vermilion accents | 4 randomized washi paper grains, townscape / mountain / vessel linework, interactive ink-seal header & enso check animations | 9 |
| **Noise Arcade** | Retro pixel-art split layout & crisp stepped animations | Note **Graphic Column** with clickable pixel RPG items (HP / Coins / LV / Stage), dot-matrix game projector & marquee | 9 |
| **Aether Sanctum** | Architectural colonnades, stained-glass rose window, celestial geometry | Archway header colonnade, stained-glass right sidebar with soft light beams, clickable rotating **Astrolabe** | 9 |

*(Add your own vault screenshots in `docs/screenshots/` using clean public sample notes before publishing.)*

---

## Key Features

- **Non-destructive theme management:** Automatically records your active CSS theme when a skin is enabled and restores it cleanly when you disable the skin or unload the plugin.
- **53 curated palettes + live Custom Color Picker:** Every skin includes 8–9 hand-tuned palettes plus real-time custom color pickers with instant preview.
- **Skin-aware View Transitions:** Each skin has its own set of randomized full-screen switch transitions and per-note transitions (`prefers-reduced-motion` is always respected).
- **Interactive task completion FX:** Checking off tasks triggers skin-matched animations (glass bubbles/ripples, Swiss geometric shards, Kanso ink brush/enso, Noise Arcade `+100` coin / combo popups, Aether light rays).
- **Performance tuned for 4K / HiDPI displays:** Zero-crash GPU/canvas throttling (automatically pauses ambient canvas loops when the window is hidden or minimized).
- **Bilingual UI (English & 简体中文):** Automatically follows your Obsidian language setting, with a manual override in **Settings -> Skin Switcher**.

---

## Installation

### Option 1: Obsidian Community Plugins *(once listed)*
1. Open **Settings -> Community plugins -> Browse**.
2. Search for **Skin Switcher**, click **Install**, and **Enable**.

### Option 2: BRAT (Beta Reviewers Auto-update Tester)
1. Install the [BRAT](https://github.com/TfTHacker/obsidian42-brat) community plugin.
2. Open **Settings -> BRAT -> Add Beta plugin** and paste:
   `https://github.com/riliqueli/obsidian-skin-switcher`
3. Enable **Skin Switcher** in **Settings -> Community plugins**.

### Option 3: Manual Installation
1. Download `main.js`, `manifest.json`, and `styles.css` from the latest [GitHub Release](https://github.com/riliqueli/obsidian-skin-switcher/releases).
2. Place them in `<your-vault>/.obsidian/plugins/skin-switcher/`.
3. Reload Obsidian and enable **Skin Switcher** in **Settings -> Community plugins**.

---

## Usage

- Click the **palette icon** in the left ribbon or the **Skin** indicator in the bottom status bar to switch skins, pick palettes, customize colors, or toggle skin-specific widgets.
- Open the **Command Palette** (`Ctrl/Cmd + P`) and search `Skin Switcher` to bind hotkeys for cycling skins, switching palettes, toggling weather, or replaying note transitions.
- Open **Settings -> Skin Switcher** to configure interface language, note transitions, motion intensity (`Rich` / `Calm` / `Off`), interactive headers, and ambient background motion.

---

## Compatibility & Internal Obsidian APIs

To provide non-destructive theme switching and note-level View Transitions, this plugin uses several guarded internal Obsidian APIs:
- `app.customCss` / `vault.getConfig('cssTheme')`: remembers your active community CSS theme when enabling a skin and restores it automatically when disabling or unloading.
- `app.changeTheme()`: switches light/dark base mode for Frosted Glass dark presets and restores light mode automatically when leaving a dark preset or unloading.
- `WorkspaceLeaf.prototype.openFile`: wrapped cleanly to play View Transition animations between notes (preserving original return values and errors, and cleanly restored on unload).
- Desktop status bar items (`addStatusBarItem`) are skipped on mobile (`Platform.isMobile`), where skins remain accessible from the ribbon icon and Command Palette.

## Development

Zero third-party runtime or build dependencies — only Node.js 18+ is required:

```bash
# Bundle src/i18n.js + src/main.js -> main.js and verify syntax
npm run build

# Run i18n parity, manifest, and Obsidian compliance checks
npm test
```

## License

[MIT](./LICENSE) © 2026 [riliqueli](https://github.com/riliqueli)
