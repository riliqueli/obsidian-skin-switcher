'use strict';
/*
 * Skin Switcher (skin-switcher)
 * Six self-contained artistic UI skins (Frosted Glass, Neo Pop, Swiss Grid,
 * Kanso Paper, Noise Arcade, Aether Sanctum) with 53 palettes, custom color
 * pickers, View Transition note animations, weather effects, and widgets.
 */

const { Plugin, Menu, Notice, MarkdownView, Modal, Setting, PluginSettingTab, Platform, WorkspaceLeaf, setIcon } = require('obsidian');
const { detectLocale, createTranslator } = require('./i18n');

let activeLang = 'auto';
const t = createTranslator(() => detectLocale(activeLang));
const skinLabel = (id) => t('skin_' + id + '_label');
const skinShort = (id) => t('skin_' + id + '_short');
const palName = (skin, id) => (id === 'custom' ? t('pal_custom') : t('pal_' + skin + '_' + id));
const weatherName = (id) => t('weather_' + id);
const modeLabel = (mode) => t('mode_' + mode);
const defaultTicker = (skin) => (skin === 'glass' || skin === 'hype' || skin === 'swiss' ? t('ticker_' + skin) : '');

function appendSvgMarkup(target, svgString) {
  const doc = target.ownerDocument;
  const parser = new DOMParser();
  const parsed = parser.parseFromString(svgString, 'image/svg+xml');
  if (!parsed || parsed.querySelector('parsererror')) return null;
  const root = parsed.documentElement;
  if (root && root.nodeName.toLowerCase() === 'svg') {
    const node = doc.importNode(root, true);
    target.appendChild(node);
    return node;
  }
  return null;
}

/* ====================== 皮肤与配色 ====================== */

const SKINS = {
  glass: { icon: 'droplet' },
  hype: { icon: 'zap' },
  swiss: { icon: 'layout-grid' },
};
const SKIN_IDS = Object.keys(SKINS);
const SKIN_CLASSES = SKIN_IDS.map((id) => 'skin-' + id);

const PALETTES = {
  glass: [
    { id: 'mist', accent: '#0a84ff', c: ['#8fb8ff', '#ffb3d1', '#b9a5ff', '#9be7dc'] },
    { id: 'aurora', accent: '#00a58e', c: ['#5ee7c4', '#7aa8ff', '#c08bff', '#b8f28a'] },
    { id: 'sunset', accent: '#ff6a3d', c: ['#ffb36b', '#ff7fa3', '#c08bff', '#ffd98a'] },
    { id: 'sakura', accent: '#ff4f8b', c: ['#ffc2d9', '#ffd9c2', '#e0c2ff', '#c2e4ff'] },
    { id: 'ocean', accent: '#2a7fff', c: ['#4aa3ff', '#38d6c8', '#5b6cff', '#8ad8ff'] },
    { id: 'graphite', accent: '#5b6b8c', c: ['#b9c4d6', '#d6d0c8', '#a9b4c8', '#cfd6dc'] },
  ],
  hype: [
    { id: 'acid', c: ['#d4f55c', '#ff4d9d', '#3d5afe', '#ff8a1f'] },
    { id: 'bubble', c: ['#ff8ad1', '#35d6ff', '#7a4dff', '#ffe14d'] },
    { id: 'cyber', c: ['#5cf5e3', '#b45cff', '#ff4d6d', '#f5e65c'] },
    { id: 'hazard', c: ['#ffd400', '#ff5a1f', '#1f6bff', '#00c853'] },
    { id: 'soda', c: ['#9dffb0', '#ff7a6b', '#5a7dff', '#ffc94d'] },
  ],
  swiss: [
    { id: 'red', accent: '#e2231a', paper: '#f1eee6', ink: '#151515', art: ['#151515', '#f1eee6'] },
    { id: 'cobalt', accent: '#1f45c8', paper: '#eef0f2', ink: '#14161a' },
    { id: 'ochre', accent: '#f2b705', paper: '#f3efe2', ink: '#171512' },
    { id: 'green', accent: '#0c7a4d', paper: '#eef0e8', ink: '#131613' },
    { id: 'orange', accent: '#f26a1b', paper: '#f2ede4', ink: '#161514' },
    { id: 'mono', accent: null, paper: '#f2f2f0', ink: '#111111' },
  ],
};

/* Custom color field keys per skin */
const CUSTOM_FIELDS = {
  glass: [
    ['accent', 'cf_glass_accent', 'cf_glass_accent_desc'],
    ['c1', 'cf_glass_c1', ''],
    ['c2', 'cf_glass_c2', ''],
    ['c3', 'cf_glass_c3', ''],
    ['c4', 'cf_glass_c4', ''],
  ],
  hype: [
    ['a', 'cf_hype_a', 'cf_hype_a_desc'],
    ['b', 'cf_hype_b', 'cf_hype_b_desc'],
    ['c', 'cf_hype_c', 'cf_hype_c_desc'],
    ['d', 'cf_hype_d', 'cf_hype_d_desc'],
  ],
  swiss: [
    ['accent', 'cf_swiss_accent', 'cf_swiss_accent_desc'],
    ['paper', 'cf_swiss_paper', 'cf_swiss_paper_desc'],
    ['ink', 'cf_swiss_ink', 'cf_swiss_ink_desc'],
  ],
};

const INLINE_VARS = [
  '--skin-accent-h', '--skin-accent-s', '--skin-accent-l',
  '--g-c1', '--g-c2', '--g-c3', '--g-c4',
  '--hy-a', '--hy-b', '--hy-c', '--hy-d', '--hy-on-a', '--hy-on-b',
  '--sw-bg', '--sw-fg', '--sw-accent', '--sw-on-accent', '--sw-art-a', '--sw-art-b',
];
/* 潮酷侧栏花样，切换笔记时由插件随机写入 */
const PATTERN_VARS = ['--hy-pat-a', '--hy-pat-a-size', '--hy-pat-b', '--hy-pat-b-size', '--hy-pat-reach'];

const DEFAULTS = {
  skin: 'none',
  prevTheme: null,
  palette: { glass: 'mist', hype: 'acid', swiss: 'red' },
  custom: {},
  drift: true,
  noteFx: true,
  tickerOn: true,
  ticker: {},
  weather: 'clear',
  module: { on: true, min: false, dx: 0, dy: 0, game: 0, art: 0 },
  poster: true,
  guides: false,
  welcomed: false,
  language: 'auto',
};

/* 切换过渡：每套皮肤一组，随机挑一种（不连续重复） */
const FX = {
  glass: ['frost', 'iris', 'depth', 'sheet'],
  hype: ['tiles', 'smash', 'slices', 'stairs'],
  swiss: ['curtain', 'pushX', 'pushY', 'columns', 'diagonal'],
  none: ['fade'],
};
/* 浏览器内核太旧、用不了 View Transitions 时的替代 */
const FX_FALLBACK = { glass: 'frost', hype: 'tiles', swiss: 'curtain', none: 'veil' };

/* 切换笔记时的过渡：每套皮肤几种，随机挑（不连续重复） */
const NOTE_FX = {
  glass: ['focus', 'lift', 'ripple'],
  hype: ['glitch', 'flip', 'stamp', 'stairs'],
  swiss: ['push', 'columns', 'triangle', 'diamond'],
};
/* 勾选任务时的特效 */
const CHECK_FX = {
  glass: ['ripple', 'bubbles', 'lens', 'sparkle'],
  swiss: ['shards', 'diamond', 'sweep', 'grid'],
};

const FACES = ['🤪', '😜', '😝', '😛', '🤣', '😂', '😎', '🥴', '🤓', '😏', '🤩', '😵', '🥳', '🤯', '🤭', '😆', '🙃', '😬', '🤤', '😋', '🤑'];
const BURST_STYLES = ['pop', 'fountain', 'stamp', 'spiral', 'rocket', 'hop'];
const ART_VARIANTS = 7;

const EASE_GLASS = 'cubic-bezier(.32, .72, 0, 1)';
const EASE_SWISS = 'cubic-bezier(.77, 0, .18, 1)';

/* ====================== 小工具 ====================== */

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));
const clamp01 = (n) => Math.min(1, Math.max(0, n));
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function pickOther(list, last) {
  if (list.length < 2) return list[0];
  let next = pick(list);
  while (next === last) next = pick(list);
  return next;
}

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function fmtDate(ms) {
  if (!ms) return '—';
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '.' + p(d.getMonth() + 1) + '.' + p(d.getDate());
}

function debounce(fn, wait) {
  let timer = 0;
  const wrapped = (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = 0;
      fn(...args);
    }, wait);
  };
  wrapped.cancel = () => {
    clearTimeout(timer);
    timer = 0;
  };
  return wrapped;
}

/* ---- 颜色 ---- */

function hexToRgb(hex) {
  let h = String(hex || '').trim().replace('#', '');
  if (h.length === 3) h = h.split('').map((ch) => ch + ch).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return [0, 0, 0];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

function rgbToHex(rgb) {
  return '#' + rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
}

function mix(a, b, t) {
  const ra = hexToRgb(a);
  const rb = hexToRgb(b);
  return rgbToHex(ra.map((v, i) => v + (rb[i] - v) * t));
}

function hexToHsl(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}

function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/* 在一块颜色上放字，深字和浅字哪个更清楚 */
function onColor(bg, dark, light) {
  const L = luminance(bg);
  const withDark = (L + 0.05) / (luminance(dark) + 0.05);
  const withLight = (luminance(light) + 0.05) / (L + 0.05);
  return withDark >= withLight ? dark : light;
}

function accentVars(hex) {
  const [h, s, l] = hexToHsl(hex);
  return { '--skin-accent-h': String(h), '--skin-accent-s': s + '%', '--skin-accent-l': l + '%' };
}

/* 把一套配色换算成要写到 body 上的变量 */
function paletteVars(skin, pal, dark) {
  if (skin === 'glass') {
    const vars = accentVars(pal.accent);
    pal.c.forEach((color, i) => (vars['--g-c' + (i + 1)] = color));
    return vars;
  }
  if (skin === 'hype') {
    const [a, b, c, d] = pal.c;
    return Object.assign(accentVars(b), {
      '--hy-a': a,
      '--hy-b': b,
      '--hy-c': c,
      '--hy-d': d,
      '--hy-on-a': onColor(a, '#0e0e10', '#ffffff'),
      '--hy-on-b': onColor(b, '#0e0e10', '#ffffff'),
    });
  }
  // swiss：深色模式下纸色和墨色对调
  const bg = dark ? pal.ink : pal.paper;
  const fg = dark ? pal.paper : pal.ink;
  let accent = pal.accent || fg;
  if (pal.accent && dark) accent = mix(accent, '#ffffff', 0.12);
  const on = pal.accent ? onColor(accent, '#151515', '#ffffff') : bg;
  const art = pal.art && pal.accent ? pal.art : [on, mix(on, accent, 0.55)];
  return Object.assign(accentVars(accent), {
    '--sw-bg': bg,
    '--sw-fg': fg,
    '--sw-accent': accent,
    '--sw-on-accent': on,
    '--sw-art-a': art[0],
    '--sw-art-b': art[1],
  });
}

/* 预设配色 → 自选颜色表单里的初始值 */
function paletteToFields(skin, pal) {
  if (skin === 'glass') return { accent: pal.accent, c1: pal.c[0], c2: pal.c[1], c3: pal.c[2], c4: pal.c[3] };
  if (skin === 'hype') return { a: pal.c[0], b: pal.c[1], c: pal.c[2], d: pal.c[3] };
  return { accent: pal.accent || pal.ink, paper: pal.paper, ink: pal.ink };
}

function fieldsToPalette(skin, f) {
  if (skin === 'glass') return { id: 'custom', accent: f.accent, c: [f.c1, f.c2, f.c3, f.c4] };
  if (skin === 'hype') return { id: 'custom', c: [f.a, f.b, f.c, f.d] };
  return { id: 'custom', accent: f.accent, paper: f.paper, ink: f.ink };
}

/* ====================== 切换过渡 ====================== */

function skyline(values, vertical) {
  // values: 每一栏露出的百分比。vertical=true 时是竖栏从上往下露出，否则是横条从左往右露出
  const n = values.length;
  const pts = ['0% 0%'];
  for (let i = 0; i < n; i++) {
    const a = ((i / n) * 100).toFixed(2);
    const b = (((i + 1) / n) * 100).toFixed(2);
    const v = values[i].toFixed(2);
    if (vertical) pts.push(`${a}% ${v}%`, `${b}% ${v}%`);
    else pts.push(`${v}% ${a}%`, `${v}% ${b}%`);
  }
  pts.push(vertical ? '100% 0%' : '0% 100%');
  return `polygon(${pts.join(', ')})`;
}

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/* 基于 View Transitions 的过渡：返回旧画面和新画面各自的动画 */
const VT_FX = {
  fade: () => ({
    anims: [
      ['old', { opacity: [1, 0] }, { duration: 420, easing: 'ease' }],
      ['new', { opacity: [0, 1] }, { duration: 420, easing: 'ease' }],
    ],
  }),

  /* 毛玻璃：从点击位置圆形展开 */
  iris: (c) => {
    const r = Math.hypot(Math.max(c.x, c.w - c.x), Math.max(c.y, c.h - c.y)) + 8;
    return {
      anims: [
        ['new', { clipPath: [`circle(0px at ${c.x}px ${c.y}px)`, `circle(${r}px at ${c.x}px ${c.y}px)`] }, { duration: 1000, easing: EASE_GLASS }],
        ['old', { transform: ['scale(1)', 'scale(.95)'], filter: ['blur(0px) brightness(1)', 'blur(8px) brightness(.9)'] }, { duration: 1000, easing: EASE_GLASS }],
      ],
    };
  },
  /* 毛玻璃：旧界面放大虚化退场，新界面从远处对焦 */
  depth: () => ({
    anims: [
      ['old', { opacity: [1, 0], transform: ['scale(1)', 'scale(1.12)'], filter: ['blur(0px)', 'blur(22px)'] }, { duration: 850, easing: EASE_GLASS }],
      ['new', { opacity: [0, 1], transform: ['scale(.9)', 'scale(1)'], filter: ['blur(22px)', 'blur(0px)'] }, { duration: 850, easing: EASE_GLASS }],
    ],
  }),
  /* 毛玻璃：新界面像一张卡片从底部滑上来 */
  sheet: () => ({
    anims: [
      ['old', { transform: ['scale(1)', 'scale(.92)'], filter: ['brightness(1)', 'brightness(.7)'] }, { duration: 900, easing: EASE_GLASS }],
      ['new', { transform: ['translateY(100%)', 'translateY(0%)'], clipPath: ['inset(0px round 40px 40px 0px 0px)', 'inset(0px round 0px 0px 0px 0px)'] }, { duration: 900, easing: EASE_GLASS }],
    ],
  }),

  /* 潮酷：横条错位撕开，旧界面抖动变色 */
  slices: () => {
    const bands = 10;
    const frames = 8;
    const widths = new Array(bands).fill(0);
    const shots = [skyline(widths, false)];
    for (let f = 1; f < frames; f++) {
      for (let b = 0; b < bands; b++) widths[b] = Math.min(100, widths[b] + rand(0, 200 / frames));
      shots.push(skyline(widths, false));
    }
    shots.push(skyline(new Array(bands).fill(100), false));
    const jolt = [];
    for (let i = 0; i < 9; i++) {
      jolt.push({
        transform: `translate(${Math.round(rand(-34, 34))}px, ${Math.round(rand(-18, 18))}px) skewX(${Math.round(rand(-6, 6))}deg)`,
        filter: i % 3 === 1 ? 'invert(1) hue-rotate(90deg)' : `hue-rotate(${Math.round(rand(0, 360))}deg) saturate(2.4)`,
      });
    }
    return {
      anims: [
        ['old', jolt, { duration: 760, easing: 'steps(9, jump-none)' }],
        ['new', { clipPath: shots }, { duration: 760, easing: 'linear' }],
      ],
    };
  },
  /* 潮酷：像素楼梯斜着扫过去 */
  stairs: () => {
    const n = 8;
    const shape = (p) => {
      const pts = ['0% 0%'];
      for (let r = 0; r < n; r++) {
        const x = (p + (r * 100) / n).toFixed(2);
        pts.push(`${x}% ${((r / n) * 100).toFixed(2)}%`, `${x}% ${(((r + 1) / n) * 100).toFixed(2)}%`);
      }
      pts.push('0% 100%');
      return `polygon(${pts.join(', ')})`;
    };
    return {
      anims: [
        ['new', { clipPath: [shape(-100), shape(100)] }, { duration: 820, easing: 'steps(14, jump-none)' }],
        ['old', [
          { transform: 'translate(0, 0)' },
          { transform: 'translate(22px, -12px)' },
          { transform: 'translate(-20px, 10px)' },
          { transform: 'translate(14px, 16px)' },
          { transform: 'translate(-10px, -8px)' },
          { transform: 'translate(0, 0)' },
        ], { duration: 820, easing: 'steps(6, jump-none)' }],
      ],
    };
  },

  /* 国际主义：整版横向推移 */
  pushX: () => {
    const dir = Math.random() < 0.5 ? 1 : -1;
    return {
      anims: [
        ['old', { transform: ['translateX(0%)', `translateX(${-100 * dir}%)`] }, { duration: 600, easing: EASE_SWISS }],
        ['new', { transform: [`translateX(${100 * dir}%)`, 'translateX(0%)'] }, { duration: 600, easing: EASE_SWISS }],
      ],
    };
  },
  /* 国际主义：整版纵向推移 */
  pushY: () => {
    const dir = Math.random() < 0.5 ? 1 : -1;
    return {
      anims: [
        ['old', { transform: ['translateY(0%)', `translateY(${-100 * dir}%)`] }, { duration: 600, easing: EASE_SWISS }],
        ['new', { transform: [`translateY(${100 * dir}%)`, 'translateY(0%)'] }, { duration: 600, easing: EASE_SWISS }],
      ],
    };
  },
  /* 国际主义：六栏网格依次落下 */
  columns: () => {
    const cols = 6;
    const steps = 14;
    const shots = [];
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const hs = [];
      for (let i = 0; i < cols; i++) hs.push(easeInOut(clamp01((t - i * 0.1) / 0.5)) * 100);
      shots.push(skyline(hs, true));
    }
    return { anims: [['new', { clipPath: shots }, { duration: 950, easing: 'linear' }]] };
  },
  /* 国际主义：斜线切过 */
  diagonal: () => ({
    anims: [
      ['new', { clipPath: ['polygon(0% 0%, 0% 0%, -45% 100%, 0% 100%)', 'polygon(0% 0%, 145% 0%, 100% 100%, 0% 100%)'] }, { duration: 750, easing: EASE_SWISS }],
    ],
  }),
};

/* 切换笔记的过渡：只作用在笔记区域（view-transition-name: skin-note）。
   c.x / c.y 是点击位置相对笔记区域左上角的坐标，c.w / c.h 是笔记区域大小 */
const EASE_SPRING = 'cubic-bezier(.34, 1.4, .64, 1)';
const NOTE_VT = {
  /* 毛玻璃：旧内容虚化后退，新内容从模糊里对焦浮上来 */
  focus: () => [
    ['old', { opacity: [1, 0], transform: ['translateY(0) scale(1)', 'translateY(-14px) scale(.975)'], filter: ['blur(0px)', 'blur(16px)'] }, { duration: 420, easing: 'cubic-bezier(.4, 0, 1, 1)' }],
    ['new', { opacity: [0, 1], transform: ['translateY(26px) scale(1.015)', 'translateY(0) scale(1)'], filter: ['blur(18px)', 'blur(0px)'] }, { duration: 720, delay: 120, easing: EASE_GLASS }],
  ],
  /* 毛玻璃：新的一页像卡片一样从下面升起，旧的一页缩小变暗 */
  lift: () => [
    ['old', { transform: ['scale(1)', 'scale(.93)'], opacity: [1, 0.15], filter: ['blur(0px)', 'blur(6px)'] }, { duration: 700, easing: EASE_GLASS }],
    ['new', { transform: ['translateY(62%)', 'translateY(0)'], clipPath: ['inset(0 round 36px)', 'inset(0 round 0px)'], opacity: [0.4, 1] }, { duration: 700, easing: EASE_GLASS }],
  ],
  /* 毛玻璃：从点击处晕开一圈 */
  ripple: (c) => {
    const r = Math.hypot(Math.max(c.x, c.w - c.x), Math.max(c.y, c.h - c.y)) + 40;
    return [
      ['old', { filter: ['blur(0px) brightness(1)', 'blur(10px) brightness(1.05)'], opacity: [1, 0.4] }, { duration: 760, easing: EASE_GLASS }],
      ['new', { clipPath: [`circle(0px at ${c.x}px ${c.y}px)`, `circle(${r}px at ${c.x}px ${c.y}px)`], filter: ['blur(8px)', 'blur(0px)'] }, { duration: 760, easing: EASE_GLASS }],
    ];
  },

  /* 潮酷：旧页面抖动变色，横条错位撕开露出新页面 */
  glitch: () => {
    const bands = 9;
    const widths = new Array(bands).fill(0);
    const shots = [skyline(widths, false)];
    for (let f = 1; f < 6; f++) {
      for (let b = 0; b < bands; b++) widths[b] = Math.min(100, widths[b] + rand(5, 45));
      shots.push(skyline(widths, false));
    }
    shots.push(skyline(new Array(bands).fill(100), false));
    const jolt = [];
    for (let i = 0; i < 7; i++) {
      jolt.push({
        transform: `translate(${Math.round(rand(-26, 26))}px, ${Math.round(rand(-10, 10))}px) skewX(${Math.round(rand(-8, 8))}deg)`,
        filter: i % 2 ? 'invert(1) hue-rotate(90deg)' : `hue-rotate(${Math.round(rand(0, 360))}deg) saturate(3)`,
      });
    }
    return [
      ['old', jolt, { duration: 480, easing: 'steps(7, jump-none)' }],
      ['new', { clipPath: shots }, { duration: 480, easing: 'steps(7, jump-none)' }],
    ];
  },
  /* 潮酷：像一张贴纸翻面 */
  flip: () => {
    const dir = Math.random() < 0.5 ? 1 : -1;
    return [
      ['old', { transform: ['perspective(1400px) rotateY(0deg)', `perspective(1400px) rotateY(${90 * dir}deg)`], filter: ['brightness(1)', 'brightness(.6)'] }, { duration: 260, easing: 'cubic-bezier(.6, 0, 1, .6)' }],
      ['new', [
        { transform: `perspective(1400px) rotateY(${-90 * dir}deg)`, offset: 0 },
        { transform: `perspective(1400px) rotateY(${-90 * dir}deg)`, offset: 0.45 },
        { transform: `perspective(1400px) rotateY(${10 * dir}deg)`, offset: 0.82 },
        { transform: 'perspective(1400px) rotateY(0deg)', offset: 1 },
      ], { duration: 580, easing: 'cubic-bezier(.2, .8, .3, 1)' }],
    ];
  },
  /* 潮酷：新页面歪着砸下来，落地弹两下 */
  stamp: () => {
    const tilt = rand(4, 9) * (Math.random() < 0.5 ? 1 : -1);
    return [
      ['old', { filter: ['brightness(1)', 'brightness(.55)'], transform: ['scale(1)', 'scale(.96)'] }, { duration: 260, easing: 'ease-in' }],
      ['new', [
        { transform: `scale(1.6) rotate(${tilt}deg)`, opacity: 0, offset: 0 },
        { transform: `scale(.94) rotate(${-tilt * 0.3}deg)`, opacity: 1, offset: 0.45 },
        { transform: `scale(1.03) rotate(${tilt * 0.15}deg)`, opacity: 1, offset: 0.65 },
        { transform: 'scale(.99) rotate(0deg)', opacity: 1, offset: 0.82 },
        { transform: 'scale(1) rotate(0deg)', opacity: 1, offset: 1 },
      ], { duration: 560, easing: 'cubic-bezier(.3, .7, .4, 1)' }],
    ];
  },
  /* 潮酷：像素楼梯一格一格斜扫过去 */
  stairs: () => {
    const n = 7;
    const shape = (p) => {
      const pts = ['0% 0%'];
      for (let r = 0; r < n; r++) {
        const x = (p - (r * 60) / n).toFixed(2);
        pts.push(`${x}% ${((r / n) * 100).toFixed(2)}%`, `${x}% ${(((r + 1) / n) * 100).toFixed(2)}%`);
      }
      pts.push('0% 100%');
      return `polygon(${pts.join(', ')})`;
    };
    return [
      ['new', { clipPath: [shape(0), shape(160)] }, { duration: 520, easing: 'steps(10, jump-none)' }],
      ['old', [{ transform: 'translate(0, 0)' }, { transform: 'translate(10px, -6px)' }, { transform: 'translate(-8px, 5px)' }, { transform: 'translate(0, 0)' }], { duration: 520, easing: 'steps(4, jump-none)' }],
    ];
  },

  /* 国际主义：整页横推 */
  push: () => {
    const d = Math.random() < 0.5 ? 1 : -1;
    return [
      ['old', { transform: ['translateX(0%)', `translateX(${-100 * d}%)`] }, { duration: 560, easing: EASE_SWISS }],
      ['new', { transform: [`translateX(${100 * d}%)`, 'translateX(0%)'] }, { duration: 560, easing: EASE_SWISS }],
    ];
  },
  /* 国际主义：六栏依次落下 */
  columns: () => {
    const cols = 6;
    const steps = 12;
    const order = [...Array(cols).keys()];
    if (Math.random() < 0.5) order.reverse();
    const shots = [];
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const hs = new Array(cols);
      order.forEach((col, i) => (hs[col] = easeInOut(clamp01((t - i * 0.09) / 0.55)) * 100));
      shots.push(skyline(hs, true));
    }
    return [['new', { clipPath: shots }, { duration: 640, easing: 'linear' }]];
  },
  /* 国际主义：一个大三角从角上推开 */
  triangle: () => {
    const corners = [
      ['0% 100%', '0% 100%', '0% 100%', 'polygon(0% 100%, 0% -100%, 200% 100%)'],
      ['100% 0%', '100% 0%', '100% 0%', 'polygon(100% 0%, 100% 200%, -100% 0%)'],
      ['0% 0%', '0% 0%', '0% 0%', 'polygon(0% 0%, 200% 0%, 0% 200%)'],
      ['100% 100%', '100% 100%', '100% 100%', 'polygon(100% 100%, -100% 100%, 100% -100%)'],
    ];
    const [a, b, cc, end] = pick(corners);
    return [
      ['new', { clipPath: [`polygon(${a}, ${b}, ${cc})`, end] }, { duration: 620, easing: EASE_SWISS }],
      ['old', { transform: ['translate(0, 0)', 'translate(0, 0) scale(.98)'] }, { duration: 620, easing: EASE_SWISS }],
    ];
  },
  /* 国际主义：从点击处展开一个菱形 */
  diamond: (c) => {
    const r = (c.w + c.h) * 1.05;
    const at = (k) => `polygon(${c.x}px ${c.y - k}px, ${c.x + k}px ${c.y}px, ${c.x}px ${c.y + k}px, ${c.x - k}px ${c.y}px)`;
    return [['new', { clipPath: [at(0), at(r)] }, { duration: 600, easing: EASE_SWISS }]];
  },
};

/* ====================== 皮肤里的装饰 ====================== */

/* 潮酷：侧栏的点阵花样（每次切换笔记随机换一种） */
const HYPE_PATTERNS = [
  (c, s) => [`radial-gradient(circle, ${c} ${s * 0.22}px, transparent ${s * 0.22 + 0.6}px)`, `${s}px ${s}px`],
  (c, s) => [`radial-gradient(circle, transparent ${s * 0.16}px, ${c} ${s * 0.16 + 0.5}px ${s * 0.26}px, transparent ${s * 0.26 + 0.5}px)`, `${s}px ${s}px`],
  (c, s) => [`conic-gradient(from 90deg at ${Math.round(s * 0.36)}px ${Math.round(s * 0.36)}px, transparent 75%, ${c} 0)`, `${s}px ${s}px`],
  (c, s) => [`repeating-conic-gradient(${c} 0 25%, transparent 0 50%)`, `${s}px ${s}px`],
  (c, s) => [`repeating-linear-gradient(45deg, ${c} 0 ${Math.max(1.5, s * 0.14)}px, transparent 0 ${s * 0.62}px)`, 'auto'],
  (c, s) => [`linear-gradient(${c} 1.5px, transparent 1.5px), linear-gradient(90deg, ${c} 1.5px, transparent 1.5px)`, `${s}px ${s}px`],
  (c, s) => [`conic-gradient(from 150deg at 50% 30%, ${c} 0 60deg, transparent 0)`, `${s}px ${s}px`],
  (c, s) => [`radial-gradient(circle at 25% 25%, ${c} ${s * 0.1}px, transparent ${s * 0.1 + 0.6}px), radial-gradient(circle at 75% 75%, ${c} ${s * 0.18}px, transparent ${s * 0.18 + 0.6}px)`, `${s}px ${s}px`],
];

/* 潮酷：主界面两边空白里的贴纸 */
const HYPE_STICKERS = [
  (col) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 4 61 37 96 38 68 59 78 94 50 73 22 94 32 59 4 38 39 37Z" fill="${col}" stroke="#0e0e10" stroke-width="5" stroke-linejoin="round"/></svg>`,
  (col) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="${col}" stroke="#0e0e10" stroke-width="5"/><circle cx="50" cy="50" r="14" fill="#0e0e10"/></svg>`,
  (col) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M8 62 Q22 30 36 62 T64 62 T92 62" fill="none" stroke="${col}" stroke-width="13" stroke-linecap="round"/></svg>`,
  (col) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M58 4 22 56h24l-8 40 40-56H52Z" fill="${col}" stroke="#0e0e10" stroke-width="5" stroke-linejoin="round"/></svg>`,
  (col) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="10" y="10" width="80" height="80" fill="${col}" stroke="#0e0e10" stroke-width="5"/><path d="M10 10h20v20H10zM50 10h20v20H50zM30 30h20v20H30zM70 30h20v20H70zM10 50h20v20H10zM50 50h20v20H50zM30 70h20v20H30zM70 70h20v20H70z" fill="#0e0e10"/></svg>`,
  (col) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 6c6 26 18 38 44 44-26 6-38 18-44 44-6-26-18-38-44-44 26-6 38-18 44-44Z" fill="${col}" stroke="#0e0e10" stroke-width="5" stroke-linejoin="round"/></svg>`,
  (col) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M10 50h80M50 10v80" stroke="${col}" stroke-width="22" stroke-linecap="round"/></svg>`,
  (col) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="none" stroke="${col}" stroke-width="14" stroke-dasharray="18 12"/></svg>`,
];

/* 国际主义：主界面空白里的几何构成（同一篇笔记每次都一样） */
function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x6d2b79f5) >>> 0;
    s ^= s >>> 13;
    return (s >>> 0) / 4294967296;
  };
}
const SWISS_SHAPES = ['tri', 'tri', 'tri', 'diamond', 'diamond', 'diamond', 'tri-outline', 'diamond-outline', 'half', 'bar', 'ring', 'dot'];
function swissShape(kind, rot, tone) {
  const t = `transform="rotate(${rot} 50 50)"`;
  switch (kind) {
    case 'tri': return `<polygon points="0,100 100,100 0,0" class="${tone}" ${t}/>`;
    case 'tri-outline': return `<polygon points="6,94 94,94 50,10" class="k-s" ${t}/>`;
    case 'diamond': return `<polygon points="50,0 100,50 50,100 0,50" class="${tone}"/>`;
    case 'diamond-outline': return `<polygon points="50,6 94,50 50,94 6,50" class="k-s"/>`;
    case 'half': return `<path d="M0 100A50 50 0 0 1 100 100Z" class="${tone}" ${t}/>`;
    case 'bar': return `<rect x="0" y="40" width="100" height="20" class="${tone}" ${t}/>`;
    case 'ring': return `<circle cx="50" cy="50" r="42" class="k-s"/>`;
    default: return `<circle cx="50" cy="50" r="26" class="${tone}"/>`;
  }
}

/* ====================== 滚动字幕、右下角模块、天气 ====================== */

const TICKER_SKINS = new Set(['glass', 'hype', 'swiss']);

const WEATHERS = [
  { id: 'clear', icon: 'sun' },
  { id: 'rain', icon: 'cloud-drizzle' },
  { id: 'storm', icon: 'cloud-lightning' },
  { id: 'frost', icon: 'snowflake' },
  { id: 'summer', icon: 'sunrise' },
];

/* ---------- 潮酷：ASCII 小游戏（自动演示），只用纯 ASCII 字符，保证等宽对齐 ---------- */
const AW = 26;
const AH = 12;
const asciiGrid = () => Array.from({ length: AH }, () => new Array(AW).fill(' '));
function put(g, x, y, s) {
  x = Math.round(x);
  y = Math.round(y);
  if (y < 0 || y >= AH) return;
  for (let i = 0; i < s.length; i++) {
    const xx = x + i;
    if (xx >= 0 && xx < AW && s[i] !== ' ') g[y][xx] = s[i];
  }
}
const irand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

const ARCADE = [
  {
    name: 'INVADERS',
    init() {
      const inv = [];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) inv.push({ c, r, on: true });
      return { inv, ox: 0, oy: 0, dir: 1, ship: 12, shots: [], n: 0, score: 0 };
    },
    step(s) {
      s.n++;
      if (s.n % 2 === 0) {
        s.ox += s.dir;
        if (s.ox <= 0 || s.ox >= AW - 19) {
          s.dir *= -1;
          if (s.n % 3 === 0) s.oy++;
        }
      }
      const alive = s.inv.filter((v) => v.on);
      if (!alive.length || s.oy > 5) return this.init();
      const target = alive[s.n % alive.length];
      const tx = s.ox + target.c * 4 + 1;
      s.ship += Math.sign(tx - s.ship);
      if (s.n % 3 === 0) s.shots.push({ x: s.ship, y: AH - 2 });
      for (const shot of s.shots) {
        shot.y--;
        for (const v of alive) {
          const ix = s.ox + v.c * 4;
          if (v.on && shot.y === 1 + s.oy + v.r && shot.x >= ix && shot.x <= ix + 2) {
            v.on = false;
            shot.y = -9;
            s.score += 10;
          }
        }
      }
      s.shots = s.shots.filter((shot) => shot.y >= 1);
      return s;
    },
    draw(s, g) {
      put(g, 0, 0, 'SCORE ' + String(s.score).padStart(4, '0'));
      for (const v of s.inv) if (v.on) put(g, s.ox + v.c * 4, 1 + s.oy + v.r, (s.n >> 1) % 2 ? '<o>' : '/o\\');
      for (const shot of s.shots) put(g, shot.x, shot.y, '|');
      put(g, s.ship - 1, AH - 1, '_A_');
    },
  },
  {
    name: 'PONG',
    init() {
      return { bx: 13, by: 6, vx: Math.random() < 0.5 ? 1 : -1, vy: Math.random() < 0.5 ? 1 : -1, l: 6, r: 6, sl: 0, sr: 0 };
    },
    step(s) {
      s.bx += s.vx;
      s.by += s.vy;
      if (s.by <= 1 || s.by >= AH - 1) s.vy *= -1;
      const chase = (p) => (Math.random() < 0.82 ? p + Math.sign(s.by - p) : p);
      if (s.vx < 0) s.l = Math.min(AH - 2, Math.max(2, chase(s.l)));
      else s.r = Math.min(AH - 2, Math.max(2, chase(s.r)));
      if (s.bx <= 2) {
        if (Math.abs(s.by - s.l) <= 1) s.vx = 1;
        else { s.sr++; s.bx = 13; s.by = irand(3, AH - 3); s.vx = 1; }
      } else if (s.bx >= AW - 3) {
        if (Math.abs(s.by - s.r) <= 1) s.vx = -1;
        else { s.sl++; s.bx = 13; s.by = irand(3, AH - 3); s.vx = -1; }
      }
      if (s.sl > 9 || s.sr > 9) return this.init();
      return s;
    },
    draw(s, g) {
      for (let y = 1; y < AH; y += 2) put(g, 13, y, ':');
      put(g, 9, 0, String(s.sl));
      put(g, 16, 0, String(s.sr));
      for (let d = -1; d <= 1; d++) {
        put(g, 1, s.l + d, '|');
        put(g, AW - 2, s.r + d, '|');
      }
      put(g, s.bx, s.by, 'O');
    },
  },
  {
    name: 'SNAKE',
    init() {
      return { body: [{ x: 6, y: 6 }, { x: 5, y: 6 }, { x: 4, y: 6 }], food: { x: 18, y: 4 }, eaten: 0 };
    },
    step(s) {
      const h = s.body[0];
      const free = (x, y) => x >= 0 && x < AW && y >= 1 && y < AH && !s.body.some((b) => b.x === x && b.y === y);
      const dx = Math.sign(s.food.x - h.x);
      const dy = Math.sign(s.food.y - h.y);
      const tries = [[dx, 0], [0, dy], [1, 0], [0, 1], [-1, 0], [0, -1]].filter(([a, b]) => a || b);
      const move = tries.find(([a, b]) => free(h.x + a, h.y + b));
      if (!move || s.body.length > 36) return this.init();
      const head = { x: h.x + move[0], y: h.y + move[1] };
      s.body.unshift(head);
      if (head.x === s.food.x && head.y === s.food.y) {
        s.eaten++;
        do {
          s.food = { x: irand(1, AW - 2), y: irand(2, AH - 2) };
        } while (!free(s.food.x, s.food.y));
      } else s.body.pop();
      return s;
    },
    draw(s, g) {
      put(g, 0, 0, 'SNAKE x' + s.eaten);
      put(g, s.food.x, s.food.y, '*');
      s.body.forEach((b, i) => put(g, b.x, b.y, i ? 'o' : '@'));
    },
  },
  {
    name: 'TETRIS',
    shapes: [
      [[0, 0], [1, 0], [2, 0], [3, 0]],
      [[0, 0], [1, 0], [0, 1], [1, 1]],
      [[0, 0], [1, 0], [2, 0], [1, 1]],
      [[0, 0], [0, 1], [1, 1], [2, 1]],
      [[1, 0], [2, 0], [0, 1], [1, 1]],
      [[0, 0], [1, 0], [1, 1], [2, 1]],
    ],
    init() {
      return this.spawn({ cells: Array.from({ length: AH - 1 }, () => new Array(10).fill(false)), lines: 0 });
    },
    hits(s, shape, x, y) {
      return shape.some(([a, b]) => x + a < 0 || x + a > 9 || y + b >= AH - 1 || (y + b >= 0 && s.cells[y + b][x + a]));
    },
    spawn(s) {
      const shape = this.shapes[irand(0, this.shapes.length - 1)];
      const width = Math.max(...shape.map((p) => p[0])) + 1;
      let best = 0;
      let bestY = -1;
      for (let x = 0; x <= 10 - width; x++) {
        let y = 0;
        while (!this.hits(s, shape, x, y + 1)) y++;
        if (y > bestY || (y === bestY && Math.random() < 0.4)) { bestY = y; best = x; }
      }
      s.piece = { shape, x: best, y: 0 };
      s.dead = this.hits(s, shape, best, 0);
      return s;
    },
    step(s) {
      if (s.dead) return this.init();
      const p = s.piece;
      if (!this.hits(s, p.shape, p.x, p.y + 1)) { p.y++; return s; }
      for (const [a, b] of p.shape) if (p.y + b >= 0) s.cells[p.y + b][p.x + a] = true;
      const kept = s.cells.filter((row) => !row.every(Boolean));
      s.lines += s.cells.length - kept.length;
      while (kept.length < AH - 1) kept.unshift(new Array(10).fill(false));
      s.cells = kept;
      return this.spawn(s);
    },
    draw(s, g) {
      const x0 = 8;
      for (let y = 0; y < AH - 1; y++) {
        put(g, x0 - 1, y, '|');
        put(g, x0 + 10, y, '|');
        for (let x = 0; x < 10; x++) if (s.cells[y][x]) put(g, x0 + x, y, '#');
      }
      put(g, x0 - 1, AH - 1, '+----------+');
      for (const [a, b] of s.piece.shape) put(g, x0 + s.piece.x + a, s.piece.y + b, '@');
      put(g, 0, 1, 'LINES');
      put(g, 0, 2, String(s.lines));
      put(g, 20, 1, 'NEXT');
      put(g, 20, 2, '?');
    },
  },
  {
    name: 'RUNNER',
    arc: [1, 2, 3, 3, 3, 2, 1],
    init() {
      return { n: 0, j: -1, obs: [AW + 4], score: 0 };
    },
    step(s) {
      s.n++;
      s.score++;
      s.obs = s.obs.map((x) => x - 1).filter((x) => x > -2);
      const last = s.obs.length ? s.obs[s.obs.length - 1] : 0;
      if (last < AW - irand(9, 15)) s.obs.push(AW + irand(0, 3));
      if (s.j >= 0) s.j = s.j + 1 >= this.arc.length ? -1 : s.j + 1;
      else if (s.obs.some((x) => x >= 6 && x <= 7)) s.j = 0;
      if (s.score > 999) return this.init();
      return s;
    },
    draw(s, g) {
      put(g, AW - 9, 0, 'HI ' + String(s.score).padStart(5, '0'));
      put(g, (AW - (s.n >> 1) % (AW + 6)) | 0, 2, '~~~');
      put(g, (AW + 10 - (s.n >> 2) % (AW + 14)) | 0, 3, '~~');
      for (let x = 0; x < AW; x++) put(g, x, AH - 1, (x + s.n) % 5 === 0 ? '.' : '_');
      for (const x of s.obs) {
        put(g, x, AH - 2, '#');
        if ((x * 7) % 3 === 0) put(g, x, AH - 3, '#');
      }
      const lift = s.j >= 0 ? this.arc[s.j] : 0;
      put(g, 3, AH - 3 - lift, ' o');
      put(g, 3, AH - 2 - lift, s.j >= 0 ? '<|>' : s.n % 2 ? '/|\\' : '-|-');
    },
  },
  {
    name: 'BREAKOUT',
    init() {
      const bricks = [];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 13; c++) bricks.push({ x: c * 2, y: 1 + r, on: true });
      return { bricks, bx: 12, by: 8, vx: 1, vy: -1, pad: 10 };
    },
    step(s) {
      let nx = s.bx + s.vx;
      let ny = s.by + s.vy;
      if (nx < 0 || nx >= AW) { s.vx *= -1; nx = s.bx + s.vx; }
      if (ny < 1) { s.vy = 1; ny = s.by + 1; }
      const brick = s.bricks.find((b) => b.on && b.y === ny && (b.x === nx || b.x + 1 === nx));
      if (brick) { brick.on = false; s.vy *= -1; ny = s.by + s.vy; }
      if (ny >= AH - 1) { s.vy = -1; ny = AH - 2; if (Math.random() < 0.3) s.vx *= -1; }
      s.bx = nx;
      s.by = ny;
      s.pad = Math.min(AW - 5, Math.max(0, s.pad + Math.sign(s.bx - 2 - s.pad) * 2));
      if (!s.bricks.some((b) => b.on)) return this.init();
      return s;
    },
    draw(s, g) {
      for (const b of s.bricks) if (b.on) put(g, b.x, b.y, (b.x / 2 + b.y) % 2 ? '[]' : '==');
      put(g, s.bx, s.by, 'o');
      put(g, s.pad, AH - 1, '=====');
    },
  },
];

/* ---------- 国际主义：动态构成（都是原创的几何构成，按这个流派的方法做，不是任何一张现成海报） ---------- */
const SWISS_ART = [
  {
    nameKey: 'swiss_art_0',
    draw(c, t, S, k) {
      const n = 8;
      const cell = S / n;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const p = 0.5 + 0.5 * Math.sin(t * 1.4 - (i + j) * 0.6);
          const s = cell * (0.16 + 0.76 * p);
          c.fillStyle = (i * 3 + j) % 11 === 4 ? k.ac : k.fg;
          c.fillRect(i * cell + (cell - s) / 2, j * cell + (cell - s) / 2, s, s);
        }
      }
    },
  },
  {
    nameKey: 'swiss_art_1',
    draw(c, t, S, k) {
      c.fillStyle = k.ac;
      c.beginPath();
      c.arc(S * (0.5 + 0.18 * Math.cos(t * 0.5)), S * (0.5 + 0.18 * Math.sin(t * 0.7)), S * 0.2, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = k.fg;
      c.lineWidth = 2.2;
      const lines = () => {
        c.beginPath();
        for (let x = -S; x < S * 2; x += 7) { c.moveTo(x, -S); c.lineTo(x, S * 2); }
        c.stroke();
      };
      lines();
      c.save();
      c.translate(S / 2, S / 2);
      c.rotate(Math.sin(t * 0.35) * 0.2);
      c.translate(-S / 2, -S / 2);
      lines();
      c.restore();
    },
  },
  {
    nameKey: 'swiss_art_2',
    draw(c, t, S, k) {
      const n = 6;
      const cell = S / n;
      const tri = (pts, color) => {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(pts[0], pts[1]);
        c.lineTo(pts[2], pts[3]);
        c.lineTo(pts[4], pts[5]);
        c.fill();
      };
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const v = Math.sin(t * 1.1 + i * 0.9 - j * 0.7);
          const x = i * cell;
          const y = j * cell;
          const flip = (i + j) % 2 === 0;
          const a = flip ? [x, y, x + cell, y, x, y + cell] : [x, y, x + cell, y, x + cell, y + cell];
          const b = flip ? [x + cell, y, x + cell, y + cell, x, y + cell] : [x, y, x + cell, y + cell, x, y + cell];
          if (v > 0) tri(a, k.fg);
          if (v > 0.62) tri(b, k.ac);
          else if (v < -0.35) tri(b, k.fg);
        }
      }
    },
  },
  {
    nameKey: 'swiss_art_3',
    draw(c, t, S, k) {
      const phase = t * 0.35;
      const whole = Math.floor(phase);
      const frac = phase - whole;
      for (let i = 10; i >= 0; i--) {
        const r = Math.pow((i + frac) / 10, 1.5) * S * 0.98;
        const idx = i - whole;
        const m = ((idx % 5) + 5) % 5;
        c.fillStyle = m === 0 ? k.ac : ((idx % 2) + 2) % 2 ? k.fg : k.bg;
        c.beginPath();
        c.moveTo(S / 2, S / 2 - r);
        c.lineTo(S / 2 + r, S / 2);
        c.lineTo(S / 2, S / 2 + r);
        c.lineTo(S / 2 - r, S / 2);
        c.fill();
      }
    },
  },
  {
    nameKey: 'swiss_art_4',
    draw(c, t, S, k) {
      const n = 11;
      const cell = S / n;
      const px = S * (0.5 + 0.34 * Math.sin(t * 0.8));
      const py = S * (0.5 + 0.34 * Math.sin(t * 1.3 + 1));
      const sigma = S * 0.2;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const x = (i + 0.5) * cell;
          const y = (j + 0.5) * cell;
          const d = Math.hypot(x - px, y - py);
          const r = cell * (0.1 + 0.38 * Math.exp(-(d * d) / (2 * sigma * sigma)));
          c.fillStyle = d < sigma * 0.85 ? k.ac : k.fg;
          c.beginPath();
          c.arc(x, y, r, 0, Math.PI * 2);
          c.fill();
        }
      }
    },
  },
  {
    nameKey: 'swiss_art_5',
    draw(c, t, S, k) {
      const now = new Date();
      const two = (v) => String(v).padStart(2, '0');
      c.fillStyle = k.fg;
      c.font = `bold ${S * 0.5}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
      c.textBaseline = 'alphabetic';
      c.fillText(two(now.getHours()), S * 0.03, S * 0.43);
      c.fillText(two(now.getMinutes()), S * 0.03, S * 0.86);
      const sec = (now.getSeconds() + now.getMilliseconds() / 1000) / 60;
      c.fillStyle = k.ac;
      c.fillRect(0, S * 0.9, S * sec, S * 0.1);
      c.beginPath();
      c.moveTo(S * sec, S * 0.9);
      c.lineTo(S * sec + S * 0.06, S * 0.95);
      c.lineTo(S * sec, S);
      c.fill();
    },
  },
];

/* ---------- 毛玻璃：天气（画在整窗的一层画布上，不挡鼠标） ---------- */
class WeatherFx {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.kind = 'clear';
    this.ptr = { x: 0.5, y: 0.5 };
    this.dark = false;
    this.reset();
  }

  reset() {
    this.drops = [];
    this.beads = [];
    this.streaks = [];
    this.bits = [];
    this.flakes = [];
    this.tips = [];
    this.motes = [];
    this.flash = 0;
    this.nextFlash = rand(5, 11);
    this.clock = 0;
  }

  /* 窗口大小没变就什么都不动：Obsidian 的 layout-change 很频繁，每次都重画会把长好的霜清掉 */
  resize(force) {
    const d = 1; // 天气是柔和的效果，不需要高分屏精度，按 1 倍画省一半以上的开销
    const w = window.innerWidth;
    const h = window.innerHeight;
    const same = !force && this.w === w && this.h === h && this.cv.width === Math.round(w * d) && this.cv.height === Math.round(h * d);
    if (same) return;
    this.w = w;
    this.h = h;
    this.cv.width = Math.round(w * d);
    this.cv.height = Math.round(h * d);
    this.ctx.setTransform(d, 0, 0, d, 0, 0);
    if (this.kind === 'frost') this.seedFrost(d);
  }

  set(kind, dark) {
    this.kind = kind;
    this.dark = !!dark;
    this.reset();
    this.resize(true);
    this.ctx.clearRect(0, 0, this.w, this.h);
    if (kind === 'rain' || kind === 'storm') for (let i = 0; i < 60; i++) this.addBead();
    if (kind === 'frost') for (let i = 0; i < 26; i++) this.flakes.push(this.newFlake(true));
    this.glints = [];
    this.residue = [];
    this.tracks = [];
    this.lights = null;
    this.fHold = 0;
    // 水珠里映出的灯光颜色：白色加当前配色的四个主色
    this.tints = ['255,255,255', '255,255,255'];
    if (typeof getComputedStyle === 'function') {
      const cs = getComputedStyle(document.body);
      for (let i = 1; i <= 4; i++) {
        const m = /^#([0-9a-f]{6})$/i.exec(cs.getPropertyValue('--g-c' + i).trim());
        if (m) { const n = parseInt(m[1], 16); this.tints.push([(n >> 16) & 255, (n >> 8) & 255, n & 255].join(',')); }
      }
    }
  }

  addBead() {
    this.beads.push({ x: rand(0, this.w), y: rand(0, this.h), r: Math.random() < 0.75 ? rand(1.05, 2.7) : rand(3, 6.3), s: rand(0.85, 1.45), tp: Math.random() < 0.4 ? rand(0.2, 0.7) : 0, c: this.tint() });
  }
  newFlake(anywhere) {
    return { x: rand(0, this.w), y: anywhere ? rand(0, this.h) : -8, r: Math.random() < 0.2 ? rand(5, 9) : rand(1.5, 4.5), v: rand(14, 40), p: rand(0, 6), a: rand(0.2, 0.9) };
  }

  tint() { return this.tints && this.tints.length ? pick(this.tints) : '255,255,255'; }

  /* 一颗水珠：像一枚小透镜。边缘一圈深色，里面上暗下亮（把背景的光倒过来），带一点灯光的颜色，左上一粒高光。
     tp 越大上端越尖（水滴形），0 就是椭圆 */
  drop(x, y, r, stretch, alpha, tp, tint) {
    const c = this.ctx, k = alpha == null ? 1 : alpha, ry = r * (stretch || 1);
    c.beginPath();
    if (tp > 0.05) {
      const top = y - ry * (1 + tp * 0.9), sh = r * (0.55 - 0.25 * tp);
      c.moveTo(x, top);
      c.bezierCurveTo(x + sh, y - ry * 0.35, x + r * 1.08, y + ry * 0.3, x, y + ry);
      c.bezierCurveTo(x - r * 1.08, y + ry * 0.3, x - sh, y - ry * 0.35, x, top);
    } else c.ellipse(x, y, r, ry, 0, 0, Math.PI * 2);
    if (r <= 1.4) {
      c.fillStyle = this.dark ? `rgba(225,235,250,${0.36 * k})` : `rgba(40,62,110,${0.36 * k})`;
      c.fill();
      return;
    }
    const g = c.createRadialGradient(x, y + ry * 0.5, r * 0.08, x, y, Math.max(r, ry) * 1.12);
    g.addColorStop(0, `rgba(${tint || '255,255,255'},${0.8 * k})`);
    g.addColorStop(0.42, this.dark ? `rgba(255,255,255,${0.07 * k})` : `rgba(110,140,195,${0.14 * k})`);
    g.addColorStop(1, this.dark ? `rgba(0,0,0,${0.62 * k})` : `rgba(18,36,84,${0.6 * k})`);
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = this.dark ? `rgba(0,0,0,${0.42 * k})` : `rgba(18,36,84,${0.38 * k})`;
    c.lineWidth = 0.7;
    c.stroke();
    c.fillStyle = `rgba(255,255,255,${0.9 * k})`;
    c.beginPath();
    c.ellipse(x - r * 0.3, y - ry * 0.38, r * 0.2, Math.max(0.5, ry * 0.12), -0.5, 0, Math.PI * 2);
    c.fill();
  }

  rain(dt, heavy) {
    const c = this.ctx;
    c.clearRect(0, 0, this.w, this.h);
    this.residue = this.residue || [];
    if (this.beads.length < (heavy ? 130 : 95) && Math.random() < dt * (heavy ? 40 : 14)) this.addBead();
    if (this.drops.length < (heavy ? 46 : 22) && Math.random() < dt * (heavy ? 12 : 4)) {
      // 每一滴的大小、长短、快慢都不一样
      this.drops.push({ x: rand(0, this.w), y: rand(-20, this.h * 0.7), r: rand(2.4, heavy ? 7.2 : 6), s: rand(1.05, 2.5), v: 0, top: rand(120, heavy ? 560 : 320), stuck: rand(0.2, 1.8), seed: rand(0, 9), gap: rand(8, 22), tp: rand(0.25, 1), c: this.tint() });
    }
    if (!heavy) {
      // 空中的细雨丝：很淡，长短不一
      while (this.streaks.length < 34) this.streaks.push({ x: rand(0, this.w), y: rand(-this.h, this.h), len: rand(10, 46), v: rand(260, 520) });
      c.lineWidth = 0.7;
      c.strokeStyle = this.dark ? 'rgba(220,235,255,.16)' : 'rgba(120,155,215,.2)';
      c.beginPath();
      for (const s of this.streaks) {
        s.y += s.v * dt;
        if (s.y - s.len > this.h) { s.y = rand(-80, -10); s.x = rand(0, this.w); }
        c.moveTo(s.x, s.y);
        c.lineTo(s.x + s.len * 0.05, s.y - s.len);
      }
      c.stroke();
    }
    for (const b of this.beads) this.drop(b.x, b.y, b.r, b.s || 1, 1, b.tp, b.c);
    // 水滴滑过之后留下一串小水珠，慢慢干掉（代替原来那条拖尾）
    for (const q of this.residue) {
      q.life -= dt * 0.3;
      if (q.life > 0) this.drop(q.x, q.y, q.r, q.s, Math.min(1, q.life * 1.6), 0, q.c);
    }
    this.residue = this.residue.filter((q) => q.life > 0);
    for (const d of this.drops) {
      if (d.stuck > 0) d.stuck -= dt;
      else {
        d.v = Math.min(d.v + 420 * dt, d.top);
        const step = d.v * dt;
        d.y += step;
        d.x += Math.sin(d.y * 0.03 + d.seed) * 0.35;
        d.gap -= step;
        if (d.gap <= 0 && this.residue.length < 160) {
          this.residue.push({ x: d.x + rand(-0.8, 0.8), y: d.y - d.r * d.s - 2, r: d.r * rand(0.16, 0.42), s: rand(0.9, 1.5), life: rand(0.6, 1), c: d.c });
          d.gap = rand(14, 40);
        }
        if (Math.random() < dt * (heavy ? 0.5 : 1)) { d.stuck = rand(0.15, 1.2); d.v = 0; }
        this.beads = this.beads.filter((b) => Math.abs(b.x - d.x) > d.r + 2 || Math.abs(b.y - d.y) > d.r * d.s + 2);
      }
      this.drop(d.x, d.y, d.r, d.s, 1, d.tp, d.c);
    }
    this.drops = this.drops.filter((d) => d.y < this.h + 30);
    if (!heavy) return;

    // 暴雨：斜着落下的雨线，落到底溅起水花
    while (this.streaks.length < 90) this.streaks.push({ x: rand(-60, this.w + 60), y: rand(-this.h, 0), len: rand(16, 34), v: rand(900, 1500) });
    c.strokeStyle = this.dark ? 'rgba(215,230,255,.3)' : 'rgba(115,150,210,.3)';
    c.lineWidth = 1.3;
    c.beginPath();
    for (const s of this.streaks) {
      s.y += s.v * dt;
      s.x -= s.v * dt * 0.16;
      c.moveTo(s.x, s.y);
      c.lineTo(s.x + s.len * 0.16, s.y - s.len);
      if (s.y > this.h - 4) {
        for (let i = 0; i < 4; i++) this.bits.push({ x: s.x, y: this.h - 3, vx: rand(-90, 90), vy: rand(-240, -90), life: 1, ring: i === 0 });
        s.x = rand(-60, this.w + 160);
        s.y = rand(-200, -10);
      }
    }
    c.stroke();
    for (const b of this.bits) {
      b.life -= dt * 2.4;
      if (b.ring) {
        c.strokeStyle = this.dark ? `rgba(220,235,255,${0.5 * b.life})` : `rgba(115,150,210,${0.4 * b.life})`;
        c.beginPath();
        c.ellipse(b.x, this.h - 2, 16 * (1 - b.life) + 3, 3 * (1 - b.life) + 1, 0, 0, Math.PI * 2);
        c.stroke();
      } else {
        b.vy += 760 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        this.drop(b.x, b.y, 1.6 * b.life + 0.6, 1);
      }
    }
    this.bits = this.bits.filter((b) => b.life > 0);
    // 偶尔一道很淡的闪电
    this.nextFlash -= dt;
    if (this.nextFlash <= 0) { this.flash = 1; this.nextFlash = rand(7, 16); }
    if (this.flash > 0) {
      const a = this.flash > 0.55 || (this.flash < 0.4 && this.flash > 0.25) ? 0.12 : 0.03;
      c.fillStyle = `rgba(255,255,255,${a})`;
      c.fillRect(0, 0, this.w, this.h);
      this.flash -= dt * 2.6;
    }
  }

  /* 霜：图形化的冰裂。只有几处，大小、深浅、粗细各不相同，留出大片空白；浅色模式用黑色，深色模式用白色 */
  seedFrost(d) {
    this.frost = this.frost || document.createElement('canvas');
    this.frost.width = this.cv.width;
    this.frost.height = this.cv.height;
    this.fctx = this.frost.getContext('2d');
    this.fctx.setTransform(d, 0, 0, d, 0, 0);
    this.tips = [];
    this.crystals = [];
    const rgb = this.dark ? '240,248,255' : '14,16,22';
    const n = irand(3, 5);
    for (let i = 0; i < n; i++) {
      const x = rand(0.04, 0.96) * this.w, y = rand(0.04, 0.96) * this.h;
      const S = Math.random() < 0.35 ? rand(1.3, 2.2) : rand(0.35, 1), A = rand(0.12, 0.85), arms = irand(2, 5), a0 = rand(0, 6.28);
      for (let k = 0; k < arms; k++) this.tips.push({ x, y, ang: a0 + (k * 6.283) / arms + rand(-0.4, 0.4), life: Math.round(irand(10, 30) * S), w: rand(0.6, 1.3) * (0.6 + S * 0.7), run: irand(3, 9), a: A, st: 4 + S * 3 });
      // 冰片：平涂的三角，偶尔一片是实色
      for (let k = irand(0, 2); k > 0; k--) {
        const a = rand(0, 6.28), b = a + rand(0.25, 0.8), r1 = rand(30, 120) * S, r2 = rand(30, 120) * S;
        this.fctx.fillStyle = `rgba(${rgb},${Math.random() < 0.3 ? A * 0.7 : rand(0.04, 0.12)})`;
        this.fctx.beginPath();
        this.fctx.moveTo(x, y);
        this.fctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
        this.fctx.lineTo(x + Math.cos(b) * r2, y + Math.sin(b) * r2);
        this.fctx.fill();
      }
    }
    for (let i = irand(4, 7); i > 0; i--) this.crystals.push({ x: rand(0, this.w), y: rand(0, this.h), R: Math.random() < 0.25 ? rand(60, 120) : rand(8, 44), rot: rand(0, 1.05), g: -rand(0, 4), kind: irand(0, 2), a: rand(0.14, 0.85), lw: rand(0.7, 2.2) });
  }

  frostFrame(dt, t) {
    const c = this.ctx;
    c.clearRect(0, 0, this.w, this.h);
    const rgb = this.dark ? '240,248,255' : '14,16,22';
    if (this.fctx && this.tips.length) {
      const f = this.fctx;
      f.lineCap = 'square';
      const grown = [];
      for (const tip of this.tips) {
        if (tip.life <= 0) continue;
        const nx = tip.x + Math.cos(tip.ang) * tip.st, ny = tip.y + Math.sin(tip.ang) * tip.st;
        f.strokeStyle = `rgba(${rgb},${tip.a * Math.min(1, tip.life / 12)})`;
        f.lineWidth = tip.w;
        f.beginPath();
        f.moveTo(tip.x, tip.y);
        f.lineTo(nx, ny);
        f.stroke();
        tip.x = nx;
        tip.y = ny;
        tip.life--;
        // 走一段直线再折一个角，折角处有机会分叉
        if (--tip.run <= 0) {
          tip.run = irand(3, 10);
          const turn = (Math.random() < 0.5 ? 1 : -1) * rand(0.35, 0.95);
          if (Math.random() < 0.4 && this.tips.length + grown.length < 220) grown.push({ x: nx, y: ny, ang: tip.ang - turn, life: Math.round(tip.life * 0.6), w: tip.w * 0.7, run: irand(3, 8), a: tip.a * rand(0.5, 1), st: tip.st });
          tip.ang += turn;
        }
      }
      this.tips = this.tips.concat(grown).filter((tip) => tip.life > 0);
    }
    // 长完停一会儿，慢慢消失，再在新的随机位置重新长，循环往复
    if (!this.tips.length) this.fHold = (this.fHold || 0) + dt; else this.fHold = 0;
    const fa = 1 - Math.min(1, Math.max(0, (this.fHold - 6) / 3));
    if (this.fHold > 9.6) { this.seedFrost(1); this.fHold = 0; }
    c.globalAlpha = fa;
    if (this.frost) c.drawImage(this.frost, 0, 0, this.w, this.h);
    c.lineCap = 'round';
    for (const k of this.crystals || []) {
      k.g = Math.min(1, k.g + dt * 0.45);
      if (k.g <= 0) continue;
      this.crystal(k.x, k.y, k.R * (1 - Math.pow(1 - k.g, 3)), k.rot + Math.sin(t * 0.2 + k.x) * 0.04, k.kind, `rgba(${rgb},${k.a * k.g})`, k.lw);
    }
    c.globalAlpha = 1;
    for (const fl of this.flakes) {
      fl.y += fl.v * dt;
      fl.x += Math.sin(t * 0.9 + fl.p) * 18 * dt;
      if (fl.y > this.h + 10) Object.assign(fl, this.newFlake(false));
      this.crystal(fl.x, fl.y, fl.r, t * 0.4 + fl.p, 3, `rgba(${rgb},${fl.a || 0.6})`, fl.r > 5 ? 1.3 : 0.9);
    }
  }

  /* 六出雪晶的线稿：kind 0 带侧枝，1 枝头带菱形，2 中间套一个六边形，3 只有六根短线（飘落的雪） */
  crystal(x, y, R, rot, kind, color, lw) {
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.strokeStyle = color;
    c.lineWidth = lw;
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      c.rotate(Math.PI / 3);
      c.moveTo(0, 0);
      c.lineTo(R, 0);
      if (kind === 0) for (const q of [0.45, 0.72]) { c.moveTo(R * q, 0); c.lineTo(R * (q + 0.16), R * 0.16); c.moveTo(R * q, 0); c.lineTo(R * (q + 0.16), -R * 0.16); }
      if (kind === 1) { c.moveTo(R, 0); c.lineTo(R * 0.86, R * 0.09); c.lineTo(R * 0.72, 0); c.lineTo(R * 0.86, -R * 0.09); c.lineTo(R, 0); }
      if (kind === 2) { c.moveTo(R * 0.5, 0); c.lineTo(R * 0.25, R * 0.433); }
    }
    c.stroke();
    c.restore();
  }

  /* 盛夏：一组组金色线纹忽远忽近地闪过。由小变大像迎面而来，由大变小像退远；纯线稿，没有光晕 */
  summer(dt, t) {
    const c = this.ctx;
    c.clearRect(0, 0, this.w, this.h);
    this.glints = this.glints || [];
    if (this.glints.length < 7 && Math.random() < dt * 1.6) {
      const near = Math.random() < 0.5;
      this.glints.push({ x: rand(0.05, 0.95) * this.w, y: rand(0.05, 0.95) * this.h, kind: irand(0, 4), age: 0, dur: rand(2.2, 5), s0: near ? rand(0.25, 0.5) : rand(1.5, 2.4), s1: near ? rand(1.5, 2.6) : rand(0.2, 0.45), rot: rand(0, 6.28), vr: rand(-0.25, 0.25), dx: rand(-26, 26), dy: rand(-18, 18), n: irand(3, 6) });
    }
    const rgb = this.dark ? '255,214,130' : '205,150,36';
    c.lineCap = 'round';
    for (const g of this.glints) {
      g.age += dt;
      const q = Math.min(1, g.age / g.dur), e = q * q * (3 - 2 * q), s = g.s0 + (g.s1 - g.s0) * e;
      const a = Math.sin(Math.PI * q) * (this.dark ? 0.6 : 0.7) * Math.min(1, 0.45 + s * 0.35);
      c.save();
      c.translate(g.x + g.dx * q, g.y + g.dy * q);
      c.rotate(g.rot + g.vr * g.age);
      c.scale(s, s);
      c.strokeStyle = `rgba(${rgb},${a})`;
      c.lineWidth = (1.1 * (0.6 + 0.5 * s)) / s;
      c.beginPath();
      if (g.kind === 0) { // 同心的弧
        for (let i = 0; i < g.n; i++) { const r = 26 + i * 15; c.moveTo(r, 0); c.arc(0, 0, r, 0, 1.1 + i * 0.22); }
      } else if (g.kind === 1) { // 扇形散开的光线
        const m = g.n * 2 + 3;
        for (let i = 0; i < m; i++) { const an = -0.7 + (i * 1.4) / (m - 1), r2 = i % 2 ? 78 : 110; c.moveTo(Math.cos(an) * 22, Math.sin(an) * 22); c.lineTo(Math.cos(an) * r2, Math.sin(an) * r2); }
      } else if (g.kind === 2) { // 水波一样的平行曲线
        for (let i = 0; i < g.n; i++) { const y = (i - g.n / 2) * 13; c.moveTo(-110, y + Math.sin(-110 * 0.055 + i * 0.5 + t * 1.4) * 7); for (let x = -100; x <= 110; x += 10) c.lineTo(x, y + Math.sin(x * 0.055 + i * 0.5 + t * 1.4) * 7); }
      } else if (g.kind === 3) { // 日轮：两个圆、一圈短芒
        c.moveTo(30, 0); c.arc(0, 0, 30, 0, 6.283); c.moveTo(20, 0); c.arc(0, 0, 20, 0, 6.283);
        for (let i = 0; i < 16; i++) { const an = (i * 6.283) / 16, r2 = i % 2 ? 50 : 62; c.moveTo(Math.cos(an) * 38, Math.sin(an) * 38); c.lineTo(Math.cos(an) * r2, Math.sin(an) * r2); }
      } else { // 套叠的菱形
        for (let i = 0; i < g.n; i++) { const r = 18 + i * 16; c.moveTo(r, 0); c.lineTo(0, r * 0.62); c.lineTo(-r, 0); c.lineTo(0, -r * 0.62); c.closePath(); }
      }
      c.stroke();
      c.restore();
    }
    this.glints = this.glints.filter((g) => g.age < g.dur);
  }

  frame(dt, t) {
    if (this.kind === 'rain') this.rain(dt, false);
    else if (this.kind === 'storm') this.rain(dt, true);
    else if (this.kind === 'frost') this.frostFrame(dt, t);
    else if (this.kind === 'summer') this.summer(dt, t);
  }
}

/* 改滚动字幕文字的小窗 */
class TickerModal extends Modal {
  constructor(app, plugin, skin) {
    super(app);
    this.plugin = plugin;
    this.skin = skin;
  }
  onOpen() {
    const { contentEl } = this;
    this.titleEl.setText(t('tickerModalTitle', { skin: skinLabel(this.skin) }));
    contentEl.createEl('p', { text: t('tickerModalDesc'), cls: 'setting-item-description' });
    const area = contentEl.createEl('textarea');
    area.value = (this.plugin.settings.ticker && this.plugin.settings.ticker[this.skin]) || defaultTicker(this.skin);
    area.rows = 4;
    area.style.width = '100%';
    new Setting(contentEl)
      .addButton((b) => b.setButtonText(t('btnRestoreDefault')).onClick(() => (area.value = defaultTicker(this.skin))))
      .addButton((b) =>
        b.setButtonText(t('btnSave')).setCta().onClick(async () => {
          await this.plugin.setTickerText(this.skin, area.value);
          this.close();
        })
      );
  }
  onClose() {
    this.contentEl.empty();
  }
}

function makeLayer() {
  const layer = document.createElement('div');
  layer.className = 'skin-fx-layer';
  document.body.appendChild(layer);
  return layer;
}

function child(layer, css, text) {
  const el = document.createElement('div');
  Object.assign(el.style, css);
  if (text) el.textContent = text;
  layer.appendChild(el);
  return el;
}

/* 遮罩式过渡：先盖住画面，换皮肤，再揭开。任何版本都能用 */
const OVERLAY_FX = {
  /* 通用退路：一层底色淡入淡出 */
  async veil(c, apply) {
    const layer = makeLayer();
    try {
      layer.style.background = 'var(--background-primary)';
      await layer.animate({ opacity: [0, 1] }, { duration: 220, fill: 'both' }).finished;
      await apply();
      await layer.animate({ opacity: [1, 0] }, { duration: 260, fill: 'both' }).finished;
    } finally {
      layer.remove();
    }
  },

  /* 毛玻璃：整个界面先结一层霜，再化开 */
  async frost(c, apply) {
    const layer = makeLayer();
    try {
      const tint = c.dark ? '20, 22, 34' : '255, 255, 255';
      const frames = {
        backdropFilter: ['blur(0px) saturate(100%)', 'blur(42px) saturate(190%)'],
        backgroundColor: [`rgba(${tint}, 0)`, `rgba(${tint}, .38)`],
      };
      await layer.animate(frames, { duration: 520, easing: EASE_GLASS, fill: 'both' }).finished;
      await apply();
      await sleep(120);
      await layer.animate(frames, { duration: 760, easing: EASE_GLASS, fill: 'both', direction: 'reverse' }).finished;
    } finally {
      layer.remove();
    }
  },

  /* 潮酷：马赛克色块随机铺满，再随机揭开 */
  async tiles(c, apply) {
    const layer = makeLayer();
    try {
      const size = Math.max(64, Math.round(Math.max(c.w, c.h) / 15));
      const cols = Math.ceil(c.w / size);
      const rows = Math.ceil(c.h / size);
      const colors = c.colors;
      const tiles = [];
      for (let r = 0; r < rows; r++) {
        for (let k = 0; k < cols; k++) {
          const roll = Math.random();
          const face = roll < 0.12;
          const el = child(layer, {
            left: k * size + 'px',
            top: r * size + 'px',
            width: size + 1 + 'px',
            height: size + 1 + 'px',
            background: face ? colors[0] : roll < 0.4 ? '#0e0e10' : pick(colors),
            fontSize: Math.round(size * 0.62) + 'px',
            transform: 'scale(0)',
          }, face ? pick(FACES) : '');
          if (face) el.className = 'skin-fx-face';
          tiles.push(el);
        }
      }
      const spread = 420;
      for (const el of tiles) {
        el.animate({ transform: ['scale(0)', 'scale(1)'] }, { duration: 90, delay: rand(0, spread), easing: 'steps(2, jump-none)', fill: 'both' });
      }
      await sleep(spread + 140);
      await apply();
      await sleep(140);
      for (const el of tiles) {
        el.animate({ transform: ['scale(1)', 'scale(0)'] }, { duration: 90, delay: rand(0, spread), easing: 'steps(2, jump-none)', fill: 'both' });
      }
      await sleep(spread + 140);
    } finally {
      layer.remove();
    }
  },

  /* 潮酷：一个大黄豆表情砸满屏幕 */
  async smash(c, apply) {
    const layer = makeLayer();
    try {
      const r = Math.hypot(Math.max(c.x, c.w - c.x), Math.max(c.y, c.h - c.y)) + 8;
      const disc = child(layer, { inset: '0', background: c.colors[0] });
      const ring = child(layer, { inset: '0', background: c.colors[1] });
      const face = child(layer, { inset: '0', fontSize: Math.round(Math.min(c.w, c.h) * 0.5) + 'px' }, pick(FACES));
      face.className = 'skin-fx-face';
      const grow = [`circle(0px at ${c.x}px ${c.y}px)`, `circle(${r}px at ${c.x}px ${c.y}px)`];
      ring.animate({ clipPath: grow }, { duration: 420, easing: 'cubic-bezier(.2, .9, .3, 1)', fill: 'both' });
      disc.animate({ clipPath: grow }, { duration: 420, delay: 110, easing: 'cubic-bezier(.2, .9, .3, 1)', fill: 'both' });
      face.animate([
        { transform: 'scale(0) rotate(-50deg)' },
        { transform: 'scale(1.3) rotate(12deg)', offset: 0.6 },
        { transform: 'scale(.92) rotate(-6deg)', offset: 0.8 },
        { transform: 'scale(1) rotate(0deg)' },
      ], { duration: 620, delay: 120, easing: 'cubic-bezier(.2, .9, .3, 1)', fill: 'both' });
      await sleep(820);
      await apply();
      await sleep(160);
      ring.remove();
      face.animate({ transform: ['scale(1) rotate(0deg)', 'scale(9) rotate(24deg)'], opacity: [1, 0] }, { duration: 520, easing: 'cubic-bezier(.6, 0, .9, .4)', fill: 'both' });
      await disc.animate({ opacity: [1, 0] }, { duration: 520, easing: 'ease-in', fill: 'both' }).finished;
    } finally {
      layer.remove();
    }
  },

  /* 国际主义：墨色和强调色两块幕布先后拉过 */
  async curtain(c, apply) {
    const layer = makeLayer();
    try {
      const vertical = Math.random() < 0.4;
      const axis = vertical ? 'Y' : 'X';
      const from = `translate${axis}(-101%)`;
      const to = `translate${axis}(101%)`;
      const ink = child(layer, { inset: '0', background: c.colors[1], transform: from });
      const accent = child(layer, { inset: '0', background: c.colors[0], transform: from });
      ink.animate({ transform: [from, 'translate(0, 0)'] }, { duration: 430, easing: EASE_SWISS, fill: 'both' });
      await accent.animate({ transform: [from, 'translate(0, 0)'] }, { duration: 430, delay: 110, easing: EASE_SWISS, fill: 'both' }).finished;
      await apply();
      await sleep(120);
      ink.remove();
      await accent.animate({ transform: ['translate(0, 0)', to] }, { duration: 480, easing: EASE_SWISS, fill: 'both' }).finished;
    } finally {
      layer.remove();
    }
  },
};

/* ====================== 国际主义：几何构成 ====================== */

/* 四种构成，画在 100×100 的画板上；位移和旋转由 CSS 变量 --px / --py 驱动 */
function artMarkup(variant) {
  switch (variant) {
    case 0: {
      const arcs = [44, 34, 24, 14]
        .map((r) => `<path class="sp-s" d="M50 ${50 - r} A${r} ${r} 0 0 1 ${50 + r} 50"/>`)
        .join('');
      return `<g class="sp-rot">${arcs}</g><circle class="sp-b" cx="50" cy="50" r="6"/>`;
    }
    case 1: {
      let x = 8;
      const bars = [2, 3, 5, 8, 12, 17]
        .map((w) => {
          const rect = `<rect class="sp-a" x="${x}" y="10" width="${w}" height="80"/>`;
          x += w + 5;
          return rect;
        })
        .join('');
      return `<g class="sp-slide-x">${bars}</g><rect class="sp-b sp-slide-y" x="0" y="45" width="100" height="10"/>`;
    }
    case 2: {
      let dots = '';
      for (let r = 0; r < 4; r++) {
        for (let k = 0; k < 4; k++) dots += `<circle class="sp-a" cx="${20 + k * 20}" cy="${20 + r * 20}" r="5"/>`;
      }
      return `${dots}<circle class="sp-b sp-follow" cx="0" cy="0" r="15"/>`;
    }
    case 4: {
      // 四个直角三角形围着中心转
      const tris = [0, 90, 180, 270]
        .map((a, i) => `<g transform="rotate(${a} 50 50)"><polygon class="${i % 2 ? 'sp-b' : 'sp-a'} sp-rot-tri" points="50,50 50,8 92,50"/></g>`)
        .join('');
      return `<g class="sp-rot">${tris}</g>`;
    }
    case 5: {
      // 一串菱形，随鼠标上下伸缩
      let ds = '';
      for (let i = 0; i < 4; i++) {
        const k = 40 - i * 10;
        ds += `<polygon class="${i % 2 ? 'sp-b' : 'sp-a'}" points="50,${50 - k} ${50 + k},50 50,${50 + k} ${50 - k},50"/>`;
      }
      return `<g class="sp-grow">${ds}</g>`;
    }
    case 6:
      // 大三角加一个跟着鼠标走的菱形
      return `<polygon class="sp-a" points="0,100 100,100 0,0"/><polygon class="sp-b sp-follow" points="0,-13 13,0 0,13 -13,0"/>`;
    default: {
      let squares = '';
      for (let i = 0; i < 5; i++) {
        const size = 84 - i * 17;
        const at = 50 - size / 2;
        squares += `<rect class="${i % 2 ? 'sp-b' : 'sp-a'}" x="${at}" y="${at}" width="${size}" height="${size}"/>`;
      }
      return `<g class="sp-grow">${squares}</g>`;
    }
  }
}

/* ====================== 自选颜色小窗 ====================== */

class PaletteModal extends Modal {
  constructor(app, plugin, skin) {
    super(app);
    this.plugin = plugin;
    this.skin = skin;
  }

  onOpen() {
    const { plugin, skin } = this;
    this.containerEl.addClass('skin-palette-modal');
    this.titleEl.setText(t('customModalTitle', { skin: skinLabel(skin) }));
    const values = plugin.customFields(skin);
    const commit = () => plugin.setCustom(skin, values);
    for (const [key, labelKey, descKey] of CUSTOM_FIELDS[skin]) {
      const row = new Setting(this.contentEl).setName(t(labelKey));
      if (descKey) row.setDesc(t(descKey));
      if (typeof row.addColorPicker === 'function') {
        row.addColorPicker((cp) =>
          cp.setValue(values[key]).onChange((v) => {
            values[key] = v;
            commit();
          })
        );
      } else {
        row.addText((txt) =>
          txt.setValue(values[key]).onChange((v) => {
            if (/^#[0-9a-fA-F]{6}$/.test(v.trim())) {
              values[key] = v.trim();
              commit();
            }
          })
        );
      }
    }
    new Setting(this.contentEl)
      .setDesc(t('customModalDesc'))
      .addButton((b) => b.setButtonText(t('btnDone')).setCta().onClick(() => this.close()));
    commit();
  }

  onClose() {
    this.contentEl.empty();
  }
}

class SkinSwitcherSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const plugin = this.plugin;
    const c = this.containerEl;
    c.empty();
    new Setting(c)
      .setName(t('settingLanguage'))
      .setDesc(t('settingLanguageDesc'))
      .addDropdown((d) => {
        d.addOption('auto', t('optLangAuto'));
        d.addOption('en', t('optLangEn'));
        d.addOption('zh', t('optLangZh'));
        d.setValue(plugin.settings.language || 'auto').onChange(async (value) => {
          plugin.settings.language = value;
          activeLang = value;
          await plugin.saveData(plugin.settings);
          plugin.refreshLanguageUi();
          this.display();
        });
      });
    new Setting(c)
      .setName(t('settingNoteFx'))
      .setDesc(t('settingNoteFxDesc'))
      .addToggle((tg) =>
        tg.setValue(!!plugin.settings.noteFx).onChange(async (value) => {
          plugin.settings.noteFx = value;
          await plugin.saveData(plugin.settings);
        })
      );

    if (plugin.artMotion) {
      new Setting(c).setName(t('headingArtSkins')).setHeading();
      new Setting(c)
        .setName(t('settingArtMotion'))
        .setDesc(t('settingArtMotionDesc'))
        .addDropdown((d) => {
          for (const value of ['full', 'calm', 'off']) d.addOption(value, modeLabel(value));
          d.setValue(plugin.settings.artMotion || 'full').onChange(async (value) => {
            plugin.settings.artMotion = value;
            plugin.artMotion.sync();
            await plugin.saveData(plugin.settings);
          });
        });
      new Setting(c)
        .setName(t('settingArtPanel'))
        .setDesc(t('settingArtPanelDesc'))
        .addToggle((tg) =>
          tg.setValue(plugin.settings.artPanel !== false).onChange(async (value) => {
            plugin.settings.artPanel = value;
            plugin.artMotion.sync();
            if (typeof plugin.polishDeco === 'function') plugin.polishDeco(true);
            await plugin.saveData(plugin.settings);
          })
        );
      new Setting(c)
        .setName(t('settingArtAmbient'))
        .setDesc(t('settingArtAmbientDesc'))
        .addToggle((tg) =>
          tg.setValue(plugin.settings.artAmbient !== false).onChange(async (value) => {
            plugin.settings.artAmbient = value;
            plugin.artMotion.sync();
            await plugin.saveData(plugin.settings);
          })
        );
    }
  }
}

/* ====================== 插件本体 ====================== */

module.exports = class SkinSwitcherPlugin extends Plugin {
  async onload() {
    this.unloaded = false;
    this.debouncers = [];
    this.pendingTimers = new Set();
    this.activeDragCleanup = null;
    const saved = (await this.loadData()) || {};
    this.settings = Object.assign({}, DEFAULTS, saved);
    activeLang = this.settings.language || 'auto';
    this.settings.palette = Object.assign({}, DEFAULTS.palette, saved.palette || {});
    this.settings.custom = Object.assign({}, saved.custom || {});
    if (this.settings.skin !== 'none' && !SKINS[this.settings.skin]) this.settings.skin = 'none';

    this.switching = false;
    this.lastFx = {};
    this.lastBurst = '';
    this.artOffset = new Map();
    this.readTokens = new WeakMap();
    this.pointer = { x: 0, y: 0, target: null, raf: 0 };

    if (!Platform.isMobile) {
      this.statusEl = this.addStatusBarItem();
      this.statusEl.addClass('skin-switcher-status');
      this.statusEl.addClass('mod-clickable');
      this.statusEl.setAttribute('aria-label', t('ariaSwitchSkin'));
      this.registerDomEvent(this.statusEl, 'click', (evt) => this.openMenu(evt));

      this.readoutEl = this.addStatusBarItem();
      this.readoutEl.addClass('skin-guide-readout');
    } else {
      this.statusEl = null;
      this.readoutEl = null;
    }

    this.guideH = document.body.createDiv({ cls: 'skin-guide-h' });
    this.guideV = document.body.createDiv({ cls: 'skin-guide-v' });
    this.glowEl = document.body.createDiv({ cls: 'skin-glass-glow' });
    // 毛玻璃的壁纸：几团柔光，切换笔记时换位置
    this.wallEl = document.body.createDiv({ cls: 'skin-glass-wall' });
    for (let i = 0; i < 5; i++) this.wallEl.createDiv();
    this.lastDown = { x: window.innerWidth / 2, y: window.innerHeight / 2, t: 0 };
    this.noteToken = 0;
    this.lastNoteFx = {};
    this.lastCheck = {};
    this.patchOpenFile();
    // 这几项是对象，单独合并，免得和默认值共用同一个对象
    this.settings.module = Object.assign({}, DEFAULTS.module, this.settings.module);
    this.settings.ticker = Object.assign({}, this.settings.ticker);
    if (!WEATHERS.some((w) => w.id === this.settings.weather)) this.settings.weather = 'clear';
    this.buildAmbient();

    this.addRibbonIcon('palette', t('ariaSwitchSkin'), (evt) => this.openMenu(evt));
    this.addSettingTab(new SkinSwitcherSettingTab(this.app, this));

    for (const id of SKIN_IDS) {
      this.addCommand({ id: 'use-' + id, name: t('cmdUseSkin', { skin: skinLabel(id) }), callback: () => this.setSkin(id) });
    }
    this.addCommand({ id: 'use-none', name: t('cmdUseNone'), callback: () => this.setSkin('none') });
    this.addCommand({
      id: 'use-next',
      name: t('cmdUseNext'),
      callback: () => {
        const order = [...SKIN_IDS, 'none'];
        this.setSkin(order[(order.indexOf(this.settings.skin) + 1) % order.length]);
      },
    });
    this.addCommand({ id: 'palette-next', name: t('cmdPaletteNext'), callback: () => this.nextPalette() });
    this.addCommand({ id: 'palette-custom', name: t('cmdPaletteCustom'), callback: () => this.openCustom() });
    this.addCommand({ id: 'glass-drift', name: t('cmdGlassDrift'), callback: () => this.toggleDrift() });
    this.addCommand({ id: 'note-fx', name: t('cmdNoteFx'), callback: () => this.toggleNoteFx() });
    this.addCommand({ id: 'weather-next', name: t('cmdWeatherNext'), callback: () => this.nextWeather() });
    this.addCommand({ id: 'module-toggle', name: t('cmdModuleToggle'), callback: () => this.toggleModule() });
    this.addCommand({ id: 'module-next', name: t('cmdModuleNext'), callback: () => this.nextModuleScene() });
    this.addCommand({ id: 'ticker-toggle', name: t('cmdTickerToggle'), callback: () => this.toggleTicker() });
    this.addCommand({ id: 'ticker-edit', name: t('cmdTickerEdit'), callback: () => this.openTickerModal() });
    this.addCommand({ id: 'swiss-guides', name: t('cmdSwissGuides'), callback: () => this.toggleGuides() });
    this.addCommand({ id: 'swiss-poster', name: t('cmdSwissPoster'), callback: () => this.togglePoster() });

    const refresh = debounce(() => { if (!this.unloaded) this.refreshPlates(); }, 120);
    const recolor = debounce(() => { if (!this.unloaded) this.applyPalette(); }, 60);
    const redeco = debounce(() => { if (!this.unloaded) this.refreshDeco(); }, 200);
    this.debouncers.push(refresh, recolor, redeco);
    this.registerEvent(this.app.workspace.on('layout-change', refresh));
    this.registerEvent(this.app.workspace.on('active-leaf-change', refresh));
    this.registerEvent(this.app.metadataCache.on('changed', refresh));
    this.registerEvent(this.app.workspace.on('css-change', recolor));
    this.registerEvent(
      this.app.workspace.on('file-open', (file) => {
        refresh();
        if (!file) return;
        this.onNoteSwap(file);
        if (!document.documentElement.dataset.skinNote) this.replayEnter();
      })
    );
    this.registerEvent(this.app.workspace.on('window-open', () => this.syncBody()));

    this.registerDomEvent(document, 'pointermove', (evt) => this.onPointerMove(evt), { passive: true });
    this.registerDomEvent(document.documentElement, 'mouseleave', () => this.glowEl.classList.remove('is-on'));
    this.registerDomEvent(document, 'pointerdown', (evt) => this.onTaskPointer(evt), true);
    this.registerDomEvent(document, 'click', (evt) => this.onTaskPointer(evt), true);
    this.registerDomEvent(document, 'pointerdown', (evt) => (this.lastDown = { x: evt.clientX, y: evt.clientY, t: Date.now() }), { capture: true, passive: true });
    this.registerDomEvent(window, 'resize', redeco);
    this.registerEvent(this.app.workspace.on('layout-change', redeco));

    this.app.workspace.onLayoutReady(async () => {
      try {
        await this.applySkin(this.settings.skin);
        if (!this.settings.welcomed) {
          this.settings.welcomed = true;
          await this.saveData(this.settings);
          new Notice(t('noticeWelcome'), 9000);
        }
      } catch (err) {
        console.error('[Skin Switcher] Failed to apply skin on startup', err);
      }
    });
  }

  refreshLanguageUi() {
    this.updateStatus();
    this.syncAmbient();
    for (const body of this.bodies()) {
      body.querySelectorAll('.swiss-plate').forEach((el) => el.remove());
    }
    this.refreshPlates();
    if (this.artMotion) {
      this.artMotion.clearDocuments();
      this.artMotion.sync();
    }
    if (typeof this.polishDeco === 'function') this.polishDeco(true);
  }

  restoreForcedDark() {
    if (!this.settings || !this.settings.forcedDark) return false;
    this.settings.forcedDark = false;
    if (typeof this.app.changeTheme === 'function' && this.isDark()) {
      this.app.changeTheme('moonstone');
    }
    return true;
  }

  onunload() {
    this.unloaded = true;
    for (const fn of this.debouncers || []) {
      if (typeof fn.cancel === 'function') fn.cancel();
    }
    this.debouncers = [];
    for (const id of this.pendingTimers || []) clearTimeout(id);
    if (this.pendingTimers) this.pendingTimers.clear();
    this.repatternTimer = null;
    if (this.activeDragCleanup) {
      this.activeDragCleanup();
      this.activeDragCleanup = null;
    }
    if (this.pointer && this.pointer.raf) {
      cancelAnimationFrame(this.pointer.raf);
      this.pointer.raf = 0;
    }
    for (const body of this.bodies()) {
      body.classList.remove(...SKIN_CLASSES, 'swiss-guides', 'glass-drift', 'hype-repattern');
      for (const name of INLINE_VARS) body.style.removeProperty(name);
      body.querySelectorAll('.swiss-plate, .skin-fx-layer, .hype-burst, .skin-deco, .skin-check-fx').forEach((el) => el.remove());
      for (const name of PATTERN_VARS) body.style.removeProperty(name);
    }
    for (const el of [this.guideH, this.guideV, this.glowEl, this.wallEl]) if (el) el.remove();
    this.unpatchOpenFile();
    this.disposeAmbient();
    for (const body of this.bodies()) delete body.dataset.skinWeather;
    delete document.documentElement.dataset.skinNote;
    if (this.noteHost) this.noteHost.style.removeProperty('view-transition-name');
    delete document.documentElement.dataset.skinFx;
    delete document.documentElement.dataset.skinFxTop;
    this.restoreForcedDark();
    if (this.settings && this.settings.skin !== 'none') this.restoreTheme();
  }

  /* ---------- 主题 ---------- */

  currentTheme() {
    const cc = this.app.customCss;
    if (cc && typeof cc.theme === 'string') return cc.theme;
    if (typeof this.app.vault.getConfig === 'function') return this.app.vault.getConfig('cssTheme') || '';
    return '';
  }

  setTheme(name) {
    const cc = this.app.customCss;
    if (!cc || typeof cc.setTheme !== 'function') return false;
    if (name && cc.themes && !cc.themes[name]) return false;
    if (this.currentTheme() === name) return false;
    cc.setTheme(name);
    return true;
  }

  restoreTheme() {
    if (this.settings.prevTheme) this.setTheme(this.settings.prevTheme);
  }

  /* ---------- 类名与配色 ---------- */

  bodies() {
    const set = new Set([document.body]);
    this.app.workspace.iterateAllLeaves((leaf) => {
      const doc = leaf.view && leaf.view.containerEl && leaf.view.containerEl.ownerDocument;
      if (doc && doc.body) set.add(doc.body);
    });
    return [...set];
  }

  isDark() {
    return document.body.classList.contains('theme-dark');
  }

  /* 某套皮肤当前用的配色（预设或自选） */
  paletteOf(skin) {
    const id = this.settings.palette[skin];
    if (id === 'custom' && this.settings.custom[skin]) return fieldsToPalette(skin, this.settings.custom[skin]);
    return PALETTES[skin].find((p) => p.id === id) || PALETTES[skin][0];
  }

  customFields(skin) {
    const base = paletteToFields(skin, this.paletteOf(skin));
    return Object.assign(base, this.settings.custom[skin] || {});
  }

  syncBody() {
    const skin = this.settings.skin;
    if (skin !== 'hype' && this.repatternTimer) {
      clearTimeout(this.repatternTimer);
      if (this.pendingTimers) this.pendingTimers.delete(this.repatternTimer);
      this.repatternTimer = null;
    }
    for (const body of this.bodies()) {
      body.classList.remove(...SKIN_CLASSES);
      if (skin !== 'none') body.classList.add('skin-' + skin);
      if (skin !== 'hype') body.classList.remove('hype-repattern');
      body.classList.toggle('swiss-guides', skin === 'swiss' && !!this.settings.guides);
      body.classList.toggle('glass-drift', skin === 'glass' && !!this.settings.drift && !reducedMotion());
    }
    this.applyPalette();
  }

  applyPalette() {
    const skin = this.settings.skin;
    const vars = skin === 'none' ? {} : paletteVars(skin, this.paletteOf(skin), this.isDark());
    for (const body of this.bodies()) {
      for (const name of INLINE_VARS) {
        if (name in vars) body.style.setProperty(name, vars[name]);
        else body.style.removeProperty(name);
      }
    }
    if (skin === 'swiss') {
      this.artColors = {
        bg: vars['--sw-bg'] || '#f1eee6',
        fg: vars['--sw-fg'] || '#151515',
        ac: vars['--sw-accent'] || '#e2231a',
      };
      if (this.modEl && this.modEl.classList.contains('is-on') && !this.settings.module.min) {
        this.drawModule(0, true);
      }
    }
  }

  async setPalette(id) {
    const skin = this.settings.skin;
    if (skin === 'none') return;
    this.settings.palette[skin] = id;
    this.applyPalette();
    await this.saveData(this.settings);
  }

  async setCustom(skin, fields) {
    this.settings.custom[skin] = Object.assign({}, fields);
    this.settings.palette[skin] = 'custom';
    if (this.settings.skin === skin) this.applyPalette();
    await this.saveData(this.settings);
  }

  nextPalette() {
    const skin = this.settings.skin;
    if (skin === 'none') {
      new Notice(t('noticePickSkinPalette'));
      return;
    }
    const ids = PALETTES[skin].map((p) => p.id);
    const next = ids[(ids.indexOf(this.settings.palette[skin]) + 1) % ids.length];
    this.setPalette(next);
    new Notice(t('noticePalette', { name: palName(skin, next) }));
  }

  openCustom() {
    const skin = this.settings.skin;
    if (skin === 'none') {
      new Notice(t('noticePickSkinCustom'));
      return;
    }
    new PaletteModal(this.app, this, skin).open();
  }

  /* 真正切换：换主题、换类名、保存。返回是否动了基础主题 */
  async applySkin(id) {
    let themeChanged = false;
    if (id !== 'glass') this.restoreForcedDark();
    if (id !== 'none') {
      const theme = this.currentTheme();
      if (theme) {
        this.settings.prevTheme = theme;
        themeChanged = this.setTheme('');
      } else if (this.settings.skin === 'none') {
        this.settings.prevTheme = '';
      }
    } else if (this.settings.prevTheme) {
      themeChanged = this.setTheme(this.settings.prevTheme);
    }

    this.settings.skin = id;
    this.syncBody();
    this.updateStatus();
    this.refreshPlates();
    this.onNoteSwap(null);
    this.syncAmbient();
    if (id !== 'glass') this.glowEl.classList.remove('is-on');
    await this.saveData(this.settings);
    return themeChanged;
  }

  updateStatus() {
    if (!this.statusEl) return;
    const id = this.settings.skin;
    this.statusEl.setText(t('statusPrefix', { name: SKINS[id] ? skinShort(id) : t('statusOriginal') }));
    this.statusEl.setAttribute('aria-label', t('ariaSwitchSkin'));
  }

  /* ---------- 带过渡的切换 ---------- */

  /* 过渡里要用到的目标皮肤颜色 */
  fxColors(id) {
    if (id === 'hype') return [...this.paletteOf('hype').c];
    if (id === 'swiss') {
      const vars = paletteVars('swiss', this.paletteOf('swiss'), this.isDark());
      return [vars['--sw-accent'], vars['--sw-fg']];
    }
    return [];
  }

  async setSkin(id, evt) {
    if (this.switching) return;
    if (id === this.settings.skin) {
      new Notice(id === 'none' ? t('noticeAlreadyOriginal') : t('noticeAlreadySkin', { skin: skinLabel(id) }));
      return;
    }
    this.switching = true;
    const root = document.documentElement;

    // 等菜单收起，免得它被拍进过渡画面里
    await nextFrame();
    await sleep(40);

    const apply = async () => {
      const themeChanged = await this.applySkin(id);
      // 基础主题的样式是异步换的，等它落定再让新画面出现
      // 注意：这里不能等 requestAnimationFrame——View Transition 更新画面期间渲染是暂停的，
      // 等下一帧会一直等不到，最后整个过渡超时作废
      await sleep(themeChanged ? (id === 'none' ? 220 : 90) : 20);
    };

    const hasVT = typeof document.startViewTransition === 'function';
    const name = pickOther(FX[id], this.lastFx[id]);
    this.lastFx[id] = name;
    const ctx = {
      x: evt && typeof evt.clientX === 'number' && evt.clientX > 0 ? evt.clientX : window.innerWidth / 2,
      y: evt && typeof evt.clientY === 'number' && evt.clientY > 0 ? evt.clientY : window.innerHeight / 2,
      w: window.innerWidth,
      h: window.innerHeight,
      dark: this.isDark(),
      colors: this.fxColors(id),
    };

    try {
      if (reducedMotion()) {
        await apply();
      } else if (OVERLAY_FX[name]) {
        await OVERLAY_FX[name](ctx, apply);
      } else if (hasVT && VT_FX[name]) {
        const spec = VT_FX[name](ctx);
        root.dataset.skinFx = name;
        if (spec.top) root.dataset.skinFxTop = spec.top;
        const transition = document.startViewTransition(apply);
        const running = [];
        try {
          await transition.ready;
          for (const [which, frames, options] of spec.anims) {
            const timing = Object.assign({ fill: 'both', pseudoElement: `::view-transition-${which}(root)` }, options);
            running.push(root.animate(frames, timing));
          }
          await transition.finished;
        } finally {
          for (const anim of running) anim.cancel();
        }
      } else {
        await OVERLAY_FX[FX_FALLBACK[id]](ctx, apply);
      }
    } catch (err) {
      console.error('[Skin Switcher] Transition animation error, switching directly', err);
    } finally {
      if (this.settings.skin !== id) {
        try {
          await this.applySkin(id);
        } catch (err2) {
          console.error('[Skin Switcher] Switch failed', err2);
          new Notice(t('noticeSwitchFailed'));
        }
      }
      delete root.dataset.skinFx;
      delete root.dataset.skinFxTop;
      this.switching = false;
    }
  }

  openMenu(evt) {
    const menu = new Menu();
    const current = this.settings.skin;
    const label = (text) =>
      menu.addItem((item) => {
        item.setTitle(text);
        if (typeof item.setIsLabel === 'function') item.setIsLabel(true);
        else item.setDisabled(true);
      });

    for (const id of SKIN_IDS) {
      menu.addItem((item) =>
        item.setTitle(skinLabel(id)).setIcon(SKINS[id].icon).setChecked(current === id).onClick((e) => this.setSkin(id, e))
      );
    }
    menu.addSeparator();
    menu.addItem((item) =>
      item.setTitle(t('menuDisable')).setIcon('undo-2').setChecked(current === 'none').onClick((e) => this.setSkin('none', e))
    );

    if (current !== 'none') {
      menu.addSeparator();
      label(t('menuPalettes'));
      const active = this.settings.palette[current];
      for (const pal of PALETTES[current]) {
        menu.addItem((item) => item.setTitle(palName(current, pal.id)).setChecked(active === pal.id).onClick(() => this.setPalette(pal.id)));
      }
      menu.addItem((item) =>
        item.setTitle(t('menuCustomColors')).setIcon('pipette').setChecked(active === 'custom').onClick(() => this.openCustom())
      );
    }
    if (current !== 'none') {
      menu.addSeparator();
      menu.addItem((item) =>
        item.setTitle(t('menuNoteFx')).setIcon('sparkles').setChecked(!!this.settings.noteFx).onClick(() => this.toggleNoteFx())
      );
    }
    if (current === 'glass') {
      menu.addItem((item) =>
        item.setTitle(t('menuGlassDrift')).setIcon('waves').setChecked(!!this.settings.drift).onClick(() => this.toggleDrift())
      );
    }
    if (current === 'swiss') {
      menu.addSeparator();
      menu.addItem((item) =>
        item.setTitle(t('menuSwissGuides')).setIcon('ruler').setChecked(!!this.settings.guides).onClick(() => this.toggleGuides())
      );
      menu.addItem((item) =>
        item.setTitle(t('menuSwissPoster')).setIcon('panel-top').setChecked(!!this.settings.poster).onClick(() => this.togglePoster())
      );
    }
    if (TICKER_SKINS.has(current)) {
      menu.addSeparator();
      if (current === 'glass') {
        const w = WEATHERS.find((x) => x.id === this.settings.weather) || WEATHERS[0];
        menu.addItem((item) => item.setTitle(t('weather_menu', { name: weatherName(w.id) })).setIcon(w.icon).onClick(() => this.nextWeather()));
      } else {
        menu.addItem((item) =>
          item.setTitle(current === 'hype' ? t('menuHypeModule') : t('menuSwissModule')).setIcon('square').setChecked(!!this.settings.module.on).onClick(() => this.toggleModule())
        );
        menu.addItem((item) => item.setTitle(t('menuResetModule')).setIcon('move').onClick(() => this.resetModulePosition()));
      }
      menu.addItem((item) => item.setTitle(t('menuTicker')).setIcon('type').setChecked(!!this.settings.tickerOn).onClick(() => this.toggleTicker()));
      menu.addItem((item) => item.setTitle(t('menuEditTicker')).setIcon('pencil').onClick(() => this.openTickerModal()));
    }
    if (evt && typeof evt.clientX === 'number') menu.showAtMouseEvent(evt);
    else menu.showAtPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
  }

  /* 同一个标签页里换了一篇笔记：把进入动画重播一遍 */
  replayEnter() {
    if (this.settings.skin === 'none' || this.switching || reducedMotion()) return;
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    const el = view && view.contentEl;
    if (!el) return;
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
  }

  /* ---------- 切换笔记的过渡 ---------- */

  /* 接管 WorkspaceLeaf.openFile：在打开笔记前后各拍一张，放过渡动画。
     其他插件也可能改写这个方法，所以卸载时只在自己仍在最外层时才还原，否则只是停用 */
  patchOpenFile() {
    if (!WorkspaceLeaf || !WorkspaceLeaf.prototype || typeof WorkspaceLeaf.prototype.openFile !== 'function') return;
    const plugin = this;
    const proto = WorkspaceLeaf.prototype;
    const original = proto.openFile;
    const wrapper = function (file, state) {
      if (!wrapper.active || !plugin.wantsNoteFx(this, file)) return original.apply(this, arguments);
      const leaf = this;
      const args = arguments;
      return plugin.noteTransition(leaf, () => original.apply(leaf, args));
    };
    wrapper.active = true;
    proto.openFile = wrapper;
    this.openFilePatch = { proto, original, wrapper };
  }

  unpatchOpenFile() {
    const p = this.openFilePatch;
    if (!p) return;
    p.wrapper.active = false;
    if (p.proto.openFile === p.wrapper) p.proto.openFile = p.original;
    this.openFilePatch = null;
  }

  wantsNoteFx(leaf, file) {
    try {
      const skin = this.settings.skin;
      if (skin === 'none' || !NOTE_FX[skin] || !this.settings.noteFx || this.switching) return false;
      if (reducedMotion()) return false;
      if (document.visibilityState !== 'visible' || document.documentElement.dataset.skinFx) return false;
      if (!file || !leaf || !leaf.view || !leaf.containerEl) return false;
      if (leaf.view.file && leaf.view.file.path === file.path) return false;
      const ws = this.app.workspace;
      if (typeof leaf.getRoot === 'function' && ws.rootSplit && leaf.getRoot() !== ws.rootSplit) return false;
      if (leaf.containerEl.ownerDocument !== document) return false;
      const host = leaf.containerEl.closest('.workspace-tab-container') || leaf.containerEl;
      const rect = host.getBoundingClientRect();
      return rect.width > 80 && rect.height > 80;
    } catch (err) {
      return false;
    }
  }

  noteTransition(leaf, run) {
    const root = document.documentElement;
    const skin = this.settings.skin;
    const host = leaf.containerEl.closest('.workspace-tab-container') || leaf.containerEl;
    const name = pickOther(NOTE_FX[skin], this.lastNoteFx[skin]);
    this.lastNoteFx[skin] = name;
    const rect = host.getBoundingClientRect();
    const recent = Date.now() - this.lastDown.t < 1500;
    const ctx = {
      x: clamp01(((recent ? this.lastDown.x : rect.left + rect.width / 2) - rect.left) / rect.width) * rect.width,
      y: clamp01(((recent ? this.lastDown.y : rect.top + rect.height / 3) - rect.top) / rect.height) * rect.height,
      w: rect.width,
      h: rect.height,
    };
    if (typeof document.startViewTransition !== 'function') {
      const done = Promise.resolve().then(() => run());
      done.then(() => {
        for (const [which, frames, options] of NOTE_VT[name](ctx)) {
          if (which === 'new' && host.animate) host.animate(frames, Object.assign({}, options, { fill: 'none' }));
        }
      }, () => {});
      return done;
    }
    const token = ++this.noteToken;
    if (this.noteHost && this.noteHost !== host) this.noteHost.style.removeProperty('view-transition-name');
    this.noteHost = host;
    host.style.setProperty('view-transition-name', 'skin-note');
    root.dataset.skinNote = name;

    let result;
    let openError;
    let failed = false;
    let transition;
    try {
      transition = document.startViewTransition(async () => {
        try {
          result = await run();
        } catch (err) {
          failed = true;
          openError = err;
          throw err;
        }
      });
    } catch (err) {
      host.style.removeProperty('view-transition-name');
      delete root.dataset.skinNote;
      return run();
    }
    const running = [];
    const cleanup = () => {
      for (const anim of running) anim.cancel();
      if (token !== this.noteToken) return;
      host.style.removeProperty('view-transition-name');
      delete root.dataset.skinNote;
    };
    transition.ready
      .then(() => {
        for (const [which, frames, options] of NOTE_VT[name](ctx)) {
          const timing = Object.assign({ fill: 'both', pseudoElement: `::view-transition-${which}(skin-note)` }, options);
          running.push(root.animate(frames, timing));
        }
      })
      .catch(() => {});
    transition.finished.then(cleanup, cleanup);
    const finishResult = () => {
      if (failed) throw openError;
      return result;
    };
    return transition.updateCallbackDone.then(finishResult, (err) => {
      if (failed) throw openError;
      throw err;
    });
  }

  async toggleNoteFx() {
    this.settings.noteFx = !this.settings.noteFx;
    await this.saveData(this.settings);
    new Notice(this.settings.noteFx ? t('noticeNoteFxOn') : t('noticeNoteFxOff'));
  }

  /* 换了一篇笔记（或刚换皮肤）：每套皮肤各自变一点花样 */
  onNoteSwap(file) {
    try {
      const skin = this.settings.skin;
      if (skin === 'glass') this.shuffleWall(!file);
      if (skin === 'hype') this.repatternHype(!!file);
      this.refreshDeco(file);
    } catch (err) {
      console.error('[Skin Switcher] Failed to update decorations', err);
    }
  }

  /* 毛玻璃：几团柔光换位置、换颜色，CSS 负责慢慢移过去 */
  shuffleWall(instant) {
    const blobs = [...this.wallEl.children];
    const colors = ['--g-c1', '--g-c2', '--g-c3', '--g-c4', '--g-c1'].sort(() => Math.random() - 0.5);
    blobs.forEach((el, i) => {
      el.style.setProperty('--bx', rand(-10, 90).toFixed(1) + 'vw');
      el.style.setProperty('--by', rand(-15, 80).toFixed(1) + 'vh');
      el.style.setProperty('--bs', rand(0.75, 1.35).toFixed(2));
      el.style.setProperty('--bc', `var(${colors[i]})`);
    });
    if (instant) {
      this.wallEl.classList.add('is-instant');
      void this.wallEl.offsetWidth;
      this.wallEl.classList.remove('is-instant');
    }
  }

  /* 潮酷：侧栏换一种点阵花样 */
  repatternHype(flash) {
    const inks = ['color-mix(in srgb, var(--hy-fg) 24%, transparent)', 'color-mix(in srgb, var(--hy-b) 55%, transparent)', 'color-mix(in srgb, var(--hy-c) 45%, transparent)', 'color-mix(in srgb, var(--hy-fg) 16%, transparent)'];
    const a = pickOther(HYPE_PATTERNS, this.lastPatA);
    const b = pick(HYPE_PATTERNS);
    this.lastPatA = a;
    const [imgA, sizeA] = a(pick(inks), Math.round(rand(10, 18)));
    const [imgB, sizeB] = b(pick(inks), Math.round(rand(8, 13)));
    if (this.repatternTimer) {
      clearTimeout(this.repatternTimer);
      if (this.pendingTimers) this.pendingTimers.delete(this.repatternTimer);
      this.repatternTimer = null;
    }
    let flashed = false;
    for (const body of this.bodies()) {
      body.style.setProperty('--hy-pat-a', imgA);
      body.style.setProperty('--hy-pat-a-size', sizeA);
      body.style.setProperty('--hy-pat-b', imgB);
      body.style.setProperty('--hy-pat-b-size', sizeB);
      body.style.setProperty('--hy-pat-reach', Math.round(rand(30, 62)) + '%');
      if (flash && !reducedMotion()) {
        body.classList.remove('hype-repattern');
        void body.offsetWidth;
        body.classList.add('hype-repattern');
        flashed = true;
      }
    }
    if (flashed) {
      const id = setTimeout(() => {
        if (this.pendingTimers) this.pendingTimers.delete(id);
        if (this.repatternTimer === id) this.repatternTimer = null;
        for (const body of this.bodies()) body.classList.remove('hype-repattern');
      }, 480);
      this.repatternTimer = id;
      if (this.pendingTimers) this.pendingTimers.add(id);
    }
  }

  /* 主界面两边空白里的装饰：潮酷是贴纸，国际主义是几何构成 */
  refreshDeco(file) {
    const skin = this.settings.skin;
    const want = skin === 'hype' || skin === 'swiss';
    this.app.workspace.iterateAllLeaves((leaf) => {
      const view = leaf.view;
      if (!(view instanceof MarkdownView) || !view.contentEl) return;
      let deco = view.contentEl.querySelector(':scope > .skin-deco');
      if (!want || !view.file) {
        if (deco) deco.remove();
        return;
      }
      if (typeof leaf.getRoot === 'function' && this.app.workspace.rootSplit && leaf.getRoot() !== this.app.workspace.rootSplit) return;
      const w = view.contentEl.clientWidth;
      const h = view.contentEl.clientHeight;
      if (!w || !h) return;
      const key = `${skin}|${view.file.path}|${Math.round(w / 40)}|${Math.round(h / 40)}`;
      if (deco && deco.dataset.key === key && !(file && file === view.file && skin === 'hype')) return;
      if (!deco) {
        deco = view.contentEl.ownerDocument.createElement('div');
        deco.className = 'skin-deco';
        view.contentEl.prepend(deco);
      }
      deco.dataset.key = key;
      deco.dataset.skin = skin;
      const line = parseFloat(getComputedStyle(document.body).getPropertyValue('--file-line-width')) || 700;
      const shift = skin === 'swiss' ? Math.min(200, w * 0.12) : 0;
      const left = Math.max(0, (w - line) / 2 - shift);
      const right = Math.max(0, w - line - left - shift * 2) + shift;
      deco.empty();
      if (skin === 'hype') this.renderHypeDeco(deco, w, h, left, right);
      else this.renderSwissDeco(deco, w, h, left, right, view.file.path);
    });
  }

  renderHypeDeco(container, w, h, left, right) {
    const sides = [];
    if (left > 64) sides.push([0, left]);
    if (right > 64) sides.push([w - right, right]);
    if (!sides.length) return;
    const doc = container.ownerDocument;
    const cols = ['var(--hy-a)', 'var(--hy-b)', 'var(--hy-c)', 'var(--hy-d)'];
    const n = Math.round(rand(3, 6));
    for (let i = 0; i < n; i++) {
      const [x0, room] = sides[i % sides.length];
      const size = Math.round(Math.min(room - 16, rand(48, 110)));
      if (size < 40) continue;
      const x = x0 + rand(8, Math.max(9, room - size - 8));
      const y = rand(0.08, 0.86) * (h - size);
      const item = doc.createElement('div');
      item.className = 'skin-deco-item';
      item.style.left = x.toFixed(0) + 'px';
      item.style.top = y.toFixed(0) + 'px';
      item.style.width = size + 'px';
      item.style.height = size + 'px';
      item.style.setProperty('--r', rand(-24, 24).toFixed(0) + 'deg');
      item.style.setProperty('--d', (i * 70).toFixed(0) + 'ms');
      if (Math.random() < 0.28) {
        const face = doc.createElement('span');
        face.className = 'skin-deco-face';
        face.style.fontSize = Math.round(size * 0.82) + 'px';
        face.textContent = pick(FACES);
        item.appendChild(face);
      } else {
        appendSvgMarkup(item, pick(HYPE_STICKERS)(pick(cols)));
      }
      container.appendChild(item);
    }
  }

  renderSwissDeco(container, w, h, left, right, path) {
    const room = Math.max(left, right);
    if (room < 120) return;
    const onRight = right >= left;
    const rnd = seeded(hash(path));
    const cell = Math.max(36, Math.min(64, Math.floor((room - 40) / 3)));
    const cols = Math.max(1, Math.min(4, Math.floor((room - 40) / cell)));
    const rows = Math.min(8, Math.floor((h * 0.8) / cell));
    const x0 = onRight ? w - 24 - cols * cell : 24;
    const y0 = Math.round(h * 0.1);
    let i = 0;
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        if (rnd() < 0.45) continue;
        const kind = SWISS_SHAPES[Math.floor(rnd() * SWISS_SHAPES.length)];
        const rot = [0, 90, 180, 270][Math.floor(rnd() * 4)];
        const span = rnd() < 0.12 && k < cols - 1 ? 2 : 1;
        const svgStr = `<svg xmlns="http://www.w3.org/2000/svg" class="skin-deco-geo" viewBox="0 0 100 100">${swissShape(kind, rot, rnd() < 0.5 ? 'k-a' : 'k-b')}</svg>`;
        const el = appendSvgMarkup(container, svgStr);
        if (el) {
          el.style.left = (x0 + k * cell) + 'px';
          el.style.top = (y0 + r * cell) + 'px';
          el.style.width = (cell * span) + 'px';
          el.style.height = (cell * span) + 'px';
          el.style.setProperty('--d', ((i++ * 45) % 900) + 'ms');
          el.style.setProperty('--spin', rnd() < 0.3 ? '1' : '0');
        }
      }
    }
  }

  /* ---------- 滚动字幕（三套皮肤都有，做成状态栏里的一项） ---------- */

  buildAmbient() {
    if (!Platform.isMobile) {
      this.tickerEl = this.addStatusBarItem();
      this.tickerEl.addClass('skin-ticker');
      const track = this.tickerEl.createDiv({ cls: 'skin-ticker-track' });
      track.createSpan();
      track.createSpan().setAttribute('aria-hidden', 'true');
      this.weatherEl = this.addStatusBarItem();
      this.weatherEl.addClass('skin-weather');
      this.weatherEl.addClass('mod-clickable');
      this.registerDomEvent(this.weatherEl, 'click', () => this.nextWeather());
    } else {
      this.tickerEl = null;
      this.weatherEl = null;
    }
    this.weatherCanvas = document.body.createEl('canvas', { cls: 'skin-weather-canvas' });
    this.weather = new WeatherFx(this.weatherCanvas);
    // 右下角模块（潮酷的小游戏、国际主义的动态构成）
    const mod = (this.modEl = document.body.createDiv({ cls: 'skin-module' }));
    const head = mod.createDiv({ cls: 'skin-module-head' });
    this.modTitle = head.createSpan({ cls: 'skin-module-title' });
    const min = head.createEl('button', { cls: 'skin-module-min', text: '–' });
    min.setAttribute('aria-label', t('ariaToggleCollapse'));
    const body = mod.createDiv({ cls: 'skin-module-body' });
    body.setAttribute('role', 'button');
    body.setAttribute('tabindex', '0');
    this.modPre = body.createEl('pre');
    this.modCanvas = body.createEl('canvas');
    this.modFoot = mod.createDiv({ cls: 'skin-module-foot' });
    this.registerDomEvent(body, 'click', () => this.nextModuleScene());
    this.registerDomEvent(body, 'keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.nextModuleScene();
      }
    });
    this.registerDomEvent(min, 'click', async (e) => {
      e.stopPropagation();
      this.settings.module.min = !this.settings.module.min;
      this.syncAmbient();
      await this.saveData(this.settings);
    });
    this.registerDomEvent(head, 'pointerdown', (e) => {
      if (e.target === min) return;
      if (this.activeDragCleanup) this.activeDragCleanup();
      const m = this.settings.module;
      const start = { x: e.clientX, y: e.clientY, dx: m.dx, dy: m.dy };
      const move = (ev) => {
        m.dx = start.dx + ev.clientX - start.x;
        m.dy = start.dy + ev.clientY - start.y;
        this.placeModule();
      };
      const cleanup = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        if (this.activeDragCleanup === cleanup) this.activeDragCleanup = null;
      };
      const up = () => {
        cleanup();
        if (!this.unloaded) this.saveData(this.settings);
      };
      this.activeDragCleanup = cleanup;
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
      e.preventDefault();
    });
    const replace = debounce(() => {
      if (this.unloaded) return;
      this.placeModule();
      if (this.weather.kind !== 'clear') this.weather.resize();
    }, 120);
    this.debouncers.push(replace);
    this.registerDomEvent(window, 'resize', replace);
    this.registerEvent(this.app.workspace.on('layout-change', replace));
    this.registerEvent(this.app.workspace.on('css-change', () => this.syncAmbient()));
    this.ambientLoop = (ts) => this.ambientFrame(ts);
    this.ambient = { raf: 0, last: 0, ascii: 0, art: 0, sky: 0, game: null, state: null };
  }

  disposeAmbient() {
    if (this.ambient && this.ambient.raf) cancelAnimationFrame(this.ambient.raf);
    for (const el of [this.modEl, this.weatherCanvas]) if (el) el.remove();
  }

  tickerText(skin) {
    const own = this.settings.ticker && this.settings.ticker[skin];
    return (own && own.trim()) || defaultTicker(skin) || '';
  }

  async setTickerText(skin, text) {
    this.settings.ticker = this.settings.ticker || {};
    const clean = (text || '').replace(/\s*\n\s*/g, '　').trim();
    if (!clean || clean === defaultTicker(skin)) delete this.settings.ticker[skin];
    else this.settings.ticker[skin] = clean;
    this.syncAmbient();
    await this.saveData(this.settings);
  }

  async toggleTicker() {
    this.settings.tickerOn = !this.settings.tickerOn;
    this.syncAmbient();
    await this.saveData(this.settings);
  }

  async toggleModule() {
    this.settings.module.on = !this.settings.module.on;
    this.syncAmbient();
    await this.saveData(this.settings);
  }

  async resetModulePosition() {
    Object.assign(this.settings.module, { dx: 0, dy: 0, min: false, on: true });
    this.syncAmbient();
    await this.saveData(this.settings);
  }

  async nextModuleScene() {
    const skin = this.settings.skin;
    const m = this.settings.module;
    if (skin === 'hype') {
      m.game = ((m.game || 0) + 1) % ARCADE.length;
      this.ambient.game = null;
    } else if (skin === 'swiss') {
      m.art = ((m.art || 0) + 1) % SWISS_ART.length;
    } else return;
    this.syncAmbient();
    if (!reducedMotion() && this.modEl.animate) {
      this.modEl.animate(
        skin === 'hype'
          ? [{ transform: 'translate(0, 0)' }, { transform: 'translate(-4px, 3px)' }, { transform: 'translate(3px, -3px)' }, { transform: 'translate(0, 0)' }]
          : [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }],
        { duration: skin === 'hype' ? 180 : 320, easing: skin === 'hype' ? 'steps(3)' : EASE_SWISS }
      );
    }
    await this.saveData(this.settings);
  }

  async setWeather(id) {
    this.settings.weather = id;
    this.syncAmbient();
    await this.saveData(this.settings);
  }

  nextWeather() {
    const i = WEATHERS.findIndex((w) => w.id === this.settings.weather);
    return this.setWeather(WEATHERS[(i + 1) % WEATHERS.length].id);
  }

  /* 把字幕、模块、天气都对齐到当前皮肤和设置 */
  syncAmbient() {
    if (!this.ambient) return;
    const skin = this.settings.skin;
    const m = this.settings.module;
    // 字幕
    const text = this.settings.tickerOn ? this.tickerText(skin) : '';
    if (this.tickerEl) {
      this.tickerEl.classList.toggle('is-on', !!text);
      const spans = this.tickerEl.querySelectorAll('.skin-ticker-track > span');
      for (const s of spans) if (s.textContent !== text) s.textContent = text;
      const pace = skin === 'glass' ? 0.75 : skin === 'swiss' ? 0.5 : 0.42;
      this.tickerEl.style.setProperty('--ticker-dur', Math.max(16, Math.round(text.length * pace)) + 's');
    }
    // 天气
    const w = WEATHERS.find((x) => x.id === this.settings.weather) || WEATHERS[0];
    const sky = skin === 'glass' && w.id !== 'clear' && !reducedMotion() ? w.id : 'clear';
    if (this.weatherEl) {
      this.weatherEl.empty();
      try {
        setIcon(this.weatherEl.createSpan({ cls: 'skin-weather-icon' }), w.icon);
      } catch (err) {
        /* Fallback to text-only if icon unavailable */
      }
      this.weatherEl.createSpan({ text: weatherName(w.id) });
      this.weatherEl.setAttribute('aria-label', t('weather_aria', { name: weatherName(w.id) }));
    }
    for (const body of this.bodies()) body.dataset.skinWeather = skin === 'glass' ? w.id : '';
    if (this.weather.kind !== sky || this.weather.dark !== this.isDark()) this.weather.set(sky, this.isDark());
    this.weatherCanvas.classList.toggle('is-on', sky !== 'clear');
    // 模块
    const showMod = (skin === 'hype' || skin === 'swiss') && m.on;
    this.modEl.classList.toggle('is-on', showMod);
    this.modEl.classList.toggle('is-min', !!m.min);
    this.modEl.dataset.skin = skin;
    if (showMod) {
      if (skin === 'hype') {
        const game = ARCADE[(m.game || 0) % ARCADE.length];
        this.modTitle.setText('> ' + game.name);
        this.modFoot.setText(t('modFootHype', { cur: ((m.game || 0) % ARCADE.length) + 1, total: ARCADE.length }));
        this.modEl.dataset.scene = String((m.game || 0) % ARCADE.length);
      } else {
        const art = SWISS_ART[(m.art || 0) % SWISS_ART.length];
        const no = String(((m.art || 0) % SWISS_ART.length) + 1).padStart(2, '0');
        this.modTitle.setText('N°' + no + ' ' + t(art.nameKey));
        this.modFoot.setText(t('modFootSwiss', { cur: no, total: String(SWISS_ART.length).padStart(2, '0') }));
        const cs = getComputedStyle(document.body);
        this.artColors = { bg: cs.getPropertyValue('--sw-bg').trim() || '#f1eee6', fg: cs.getPropertyValue('--sw-fg').trim() || '#151515', ac: cs.getPropertyValue('--sw-accent').trim() || '#e2231a' };
      }
      this.placeModule();
    }
    const need = (showMod && !m.min) || sky !== 'clear';
    if (need && !this.ambient.raf) {
      this.ambient.last = 0;
      this.ambient.raf = requestAnimationFrame(this.ambientLoop);
    } else if (!need && this.ambient.raf) {
      cancelAnimationFrame(this.ambient.raf);
      this.ambient.raf = 0;
    }
    if (showMod && !m.min) this.drawModule(0, true);
  }

  /* 模块默认停在主界面的右下角（主界面、右侧栏和底栏交界的地方） */
  placeModule() {
    if (!this.modEl || !this.modEl.classList.contains('is-on')) return;
    const root = document.querySelector('.workspace-split.mod-root');
    const r = root ? root.getBoundingClientRect() : { right: window.innerWidth, bottom: window.innerHeight };
    const w = this.modEl.offsetWidth;
    const h = this.modEl.offsetHeight;
    const m = this.settings.module;
    const x = Math.min(window.innerWidth - w - 4, Math.max(4, r.right - w - 18 + m.dx));
    const y = Math.min(window.innerHeight - h - 4, Math.max(4, r.bottom - h - 18 + m.dy));
    this.modEl.style.left = Math.round(x) + 'px';
    this.modEl.style.top = Math.round(y) + 'px';
  }

  ambientFrame(ts) {
    const a = this.ambient;
    a.raf = requestAnimationFrame(this.ambientLoop);
    try {
      const dt = a.last ? Math.min(0.1, (ts - a.last) / 1000) : 0.016;
      if (this.weather.kind !== 'clear') {
        if (ts - a.sky >= 30) {
          this.weather.frame(a.sky ? Math.min(0.1, (ts - a.sky) / 1000) : 0.03, ts / 1000);
          a.sky = ts;
        }
      }
      a.last = ts;
      this.drawModule(ts, false, dt);
    } catch (err) {
      console.error('[Skin Switcher] Ambient module stopped due to error', err);
      cancelAnimationFrame(a.raf);
      a.raf = 0;
    }
  }

  drawModule(ts, force) {
    const skin = this.settings.skin;
    const m = this.settings.module;
    const a = this.ambient;
    if (!this.modEl.classList.contains('is-on') || m.min) return;
    if (skin === 'hype') {
      const still = reducedMotion();
      if (!force && (still || ts - a.ascii < 110)) return;
      a.ascii = ts;
      const game = ARCADE[(m.game || 0) % ARCADE.length];
      if (a.game !== game) {
        a.game = game;
        a.state = game.init();
        if (still) for (let i = 0; i < 24; i++) a.state = game.step(a.state);
      } else if (!force) a.state = game.step(a.state);
      const g = asciiGrid();
      game.draw(a.state, g);
      this.modPre.textContent = g.map((row) => row.join('')).join('\n');
    } else if (skin === 'swiss') {
      if (!force && (reducedMotion() || ts - a.art < 33)) return;
      a.art = ts;
      const cv = this.modCanvas;
      const S = 200;
      const d = Math.min(window.devicePixelRatio || 1, 2);
      if (cv.width !== S * d) {
        cv.width = S * d;
        cv.height = S * d;
      }
      const c = cv.getContext('2d');
      const k = this.artColors || { bg: '#f1eee6', fg: '#151515', ac: '#e2231a' };
      c.setTransform(d, 0, 0, d, 0, 0);
      c.fillStyle = k.bg;
      c.fillRect(0, 0, S, S);
      c.save();
      c.beginPath();
      c.rect(0, 0, S, S);
      c.clip();
      SWISS_ART[(m.art || 0) % SWISS_ART.length].draw(c, ts / 1000, S, k);
      c.restore();
    }
  }

  openTickerModal() {
    const skin = this.settings.skin;
    if (!TICKER_SKINS.has(skin)) {
      new Notice(t('noticePickTickerSkin'));
      return;
    }
    new TickerModal(this.app, this, skin).open();
  }

  /* ---------- Apple Glass ---------- */

  async toggleDrift() {
    this.settings.drift = !this.settings.drift;
    this.syncBody();
    await this.saveData(this.settings);
    if (this.settings.skin !== 'glass') new Notice(t('noticeGlassDriftOnly'));
  }

  /* ---------- 潮酷：勾选任务时蹦黄豆表情 ---------- */

  /* 勾选任务的特效。
     实时预览里 Obsidian 在按下鼠标时就改了文档并重画那一行，等到 click 时原来的复选框可能已经被换掉，
     所以不依赖 click 的目标：按下时记住位置和原状态，随后几次去看同一位置上的复选框有没有变成已勾选 */
  onTaskPointer(evt) {
    const skin = this.settings.skin;
    if (skin === 'none' || (evt.button !== undefined && evt.button !== 0)) return;
    const el = evt.target;
    const isBox = (n) => !!n && n.tagName === 'INPUT' && n.type === 'checkbox' && n.classList.contains('task-list-item-checkbox');
    if (!isBox(el)) return;
    const r = el.getBoundingClientRect();
    const x = r.width ? r.left + r.width / 2 : evt.clientX;
    const y = r.height ? r.top + r.height / 2 : evt.clientY;
    const row = el.closest('.task-list-item, .HyperMD-task-line, li, .cm-line');
    const rowRect = row ? row.getBoundingClientRect() : null;
    const before = evt.type === 'click' ? !el.checked : el.checked;
    if (before) return;
    const token = (this.taskToken = (this.taskToken || 0) + 1);
    const look = () => {
      if (this.unloaded || token !== this.taskToken) return true;
      let now = el.isConnected ? el : null;
      if (!now || !now.checked) {
        const hit = document.elementFromPoint(x, y);
        if (isBox(hit)) now = hit;
      }
      if (!now || !now.checked) return false;
      this.taskToken++;
      if (Date.now() - (this.taskFired || 0) < 250) return true;
      this.taskFired = Date.now();
      if (skin === 'hype') this.burst(x, y);
      else this.checkFx(skin, x, y, rowRect);
      return true;
    };
    for (const ms of [30, 90, 180, 320, 520, 800]) {
      const id = setTimeout(() => {
        this.pendingTimers.delete(id);
        look();
      }, ms);
      this.pendingTimers.add(id);
    }
  }

  /* 毛玻璃和国际主义的勾选特效 */
  checkFx(skin, x, y, rowRect) {
    if (reducedMotion() || !CHECK_FX[skin]) return;
    const style = this.forceCheck || pickOther(CHECK_FX[skin], this.lastCheck[skin]);
    this.lastCheck[skin] = style;
    const make = (cls, css) => {
      const el = document.body.createDiv({ cls: 'skin-check-fx ' + cls });
      Object.assign(el.style, { left: x + 'px', top: y + 'px' }, css || {});
      return el;
    };
    const play = (el, frames, options) => {
      const anim = el.animate(frames, Object.assign({ fill: 'both' }, options));
      anim.onfinish = () => el.remove();
      anim.oncancel = () => el.remove();
    };
    const c = 'translate(-50%, -50%) ';

    if (skin === 'glass') {
      if (style === 'ripple') {
        // 一圈一圈的玻璃波纹
        for (let i = 0; i < 3; i++) {
          play(make('cfx-ring'), [
            { transform: c + 'scale(.2)', opacity: 0.95 },
            { transform: c + `scale(${2.6 + i * 1.3})`, opacity: 0 },
          ], { duration: 900 + i * 160, delay: i * 120, easing: EASE_GLASS });
        }
        play(make('cfx-dot'), [
          { transform: c + 'scale(.3)', opacity: 1 },
          { transform: c + 'scale(1.6)', opacity: 0 },
        ], { duration: 520, easing: 'ease-out' });
      } else if (style === 'bubbles') {
        // 一串玻璃泡泡往上飘，最后啵地破掉
        const n = Math.round(rand(7, 11));
        for (let i = 0; i < n; i++) {
          const size = rand(10, 30);
          const dx = rand(-50, 50);
          const up = rand(70, 170);
          const wob = rand(8, 18) * (Math.random() < 0.5 ? 1 : -1);
          play(make('cfx-bubble', { width: size + 'px', height: size + 'px' }), [
            { transform: c + 'translate(0, 0) scale(.2)', opacity: 0 },
            { transform: c + `translate(${dx * 0.3 + wob}px, ${-up * 0.35}px) scale(1)`, opacity: 1, offset: 0.3 },
            { transform: c + `translate(${dx * 0.7 - wob}px, ${-up * 0.75}px) scale(1)`, opacity: 1, offset: 0.78 },
            { transform: c + `translate(${dx}px, ${-up}px) scale(1.5)`, opacity: 0 },
          ], { duration: rand(1000, 1500), delay: i * 50, easing: 'cubic-bezier(.3, .6, .4, 1)' });
        }
      } else if (style === 'lens') {
        // 一枚放大镜一样的玻璃片鼓起来，再收回去
        play(make('cfx-lens'), [
          { transform: c + 'scale(0)', opacity: 0 },
          { transform: c + 'scale(1.08)', opacity: 1, offset: 0.35 },
          { transform: c + 'scale(1)', opacity: 1, offset: 0.55 },
          { transform: c + 'scale(1.25)', opacity: 0 },
        ], { duration: 1100, easing: EASE_SPRING });
      } else {
        // 几颗四角星闪一下
        const n = 6;
        for (let i = 0; i < n; i++) {
          const a = (Math.PI * 2 * i) / n + rand(-0.3, 0.3);
          const d = rand(26, 62);
          play(make('cfx-spark', { width: rand(12, 22) + 'px', height: rand(12, 22) + 'px' }), [
            { transform: c + 'translate(0, 0) scale(0) rotate(0deg)', opacity: 1 },
            { transform: c + `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d}px) scale(1.15) rotate(90deg)`, opacity: 1, offset: 0.5 },
            { transform: c + `translate(${Math.cos(a) * d * 1.1}px, ${Math.sin(a) * d * 1.1}px) scale(0) rotate(180deg)`, opacity: 0 },
          ], { duration: 820, delay: i * 40, easing: EASE_SPRING });
        }
      }
      return;
    }

    // 国际主义
    if (style === 'shards') {
      // 八个三角沿 45° 方向射出去
      for (let i = 0; i < 8; i++) {
        const a = (i * 45 * Math.PI) / 180;
        const d = i % 2 ? 46 : 70;
        play(make('cfx-tri' + (i % 2 ? ' is-ink' : '')), [
          { transform: c + `rotate(${i * 45 + 90}deg) scale(.2)`, opacity: 1 },
          { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px)) rotate(${i * 45 + 90}deg) scale(1)`, opacity: 1, offset: 0.6 },
          { transform: `translate(calc(-50% + ${Math.cos(a) * d * 1.15}px), calc(-50% + ${Math.sin(a) * d * 1.15}px)) rotate(${i * 45 + 90}deg) scale(0)`, opacity: 1 },
        ], { duration: 640, easing: 'steps(6, jump-none)' });
      }
    } else if (style === 'diamond') {
      // 菱形框放大转半圈，中间一颗实心菱形
      play(make('cfx-diamond'), [
        { transform: c + 'rotate(45deg) scale(.2)', opacity: 1 },
        { transform: c + 'rotate(135deg) scale(3.4)', opacity: 1, offset: 0.7 },
        { transform: c + 'rotate(135deg) scale(4)', opacity: 0 },
      ], { duration: 720, easing: EASE_SWISS });
      play(make('cfx-diamond is-fill'), [
        { transform: c + 'rotate(45deg) scale(0)' },
        { transform: c + 'rotate(45deg) scale(1.1)', offset: 0.4 },
        { transform: c + 'rotate(45deg) scale(1)', offset: 0.75 },
        { transform: c + 'rotate(45deg) scale(0)' },
      ], { duration: 820, easing: EASE_SWISS });
    } else if (style === 'sweep' && rowRect) {
      // 一条色带从勾选框扫过整行，带着三角形的头
      const width = Math.max(120, rowRect.right - x);
      const bar = make('cfx-bar', { top: rowRect.top + rowRect.height / 2 + 'px', width: width + 'px' });
      play(bar, [
        { transform: 'translateY(-50%) scaleX(0)', transformOrigin: 'left center' },
        { transform: 'translateY(-50%) scaleX(1)', transformOrigin: 'left center', offset: 0.45 },
        { transform: 'translateY(-50%) scaleX(1)', transformOrigin: 'right center', offset: 0.55 },
        { transform: 'translateY(-50%) scaleX(0)', transformOrigin: 'right center' },
      ], { duration: 820, easing: EASE_SWISS });
      play(make('cfx-tri', { top: rowRect.top + rowRect.height / 2 + 'px' }), [
        { transform: c + 'rotate(90deg) translate(0, 0)', opacity: 1 },
        { transform: `translate(calc(-50% + ${width}px), -50%) rotate(90deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate(calc(-50% + ${width + 40}px), -50%) rotate(90deg) scale(0)`, opacity: 1 },
      ], { duration: 820, easing: EASE_SWISS });
    } else {
      // 九宫格小方块依次亮起又熄灭
      const step = 19;
      let i = 0;
      for (let r = -1; r <= 1; r++) {
        for (let k = -1; k <= 1; k++) {
          if (!r && !k) continue;
          play(make('cfx-sq' + ((r + k) % 2 ? ' is-ink' : ''), { left: x + k * step + 'px', top: y + r * step + 'px' }), [
            { transform: c + 'scale(0)' },
            { transform: c + 'scale(1)', offset: 0.35 },
            { transform: c + 'scale(1)', offset: 0.7 },
            { transform: c + 'scale(0)' },
          ], { duration: 700, delay: i++ * 45, easing: 'steps(3, jump-none)' });
        }
      }
    }
  }

  burst(x, y) {
    if (reducedMotion()) return;
    const style = this.forceBurst || pickOther(BURST_STYLES, this.lastBurst);
    this.lastBurst = style;
    // 有时清一色同一个表情，有时大杂烩
    const one = pick(FACES);
    const same = Math.random() < 0.3;
    const face = () => (same ? one : pick(FACES));
    const origin = 'translate(-50%, -50%) ';

    const spawn = (size, text) => {
      const el = document.createElement('span');
      el.className = 'hype-burst';
      el.textContent = text || face();
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      el.style.fontSize = Math.round(size) + 'px';
      document.body.appendChild(el);
      return el;
    };
    const play = (el, frames, options) => {
      const anim = el.animate(frames, Object.assign({ fill: 'both' }, options));
      anim.onfinish = () => el.remove();
      anim.oncancel = () => el.remove();
    };

    if (style === 'pop') {
      // 向四周炸开
      const n = Math.round(rand(8, 13));
      for (let i = 0; i < n; i++) {
        const angle = (Math.PI * 2 * i) / n + rand(0, 0.5);
        const dist = rand(70, 170);
        play(spawn(rand(26, 46)), [
          { transform: origin + 'scale(.3)', opacity: 1 },
          { transform: `${origin}translate(${Math.cos(angle) * dist}px, ${Math.sin(angle) * dist}px) scale(1.2) rotate(${rand(-160, 160)}deg)`, opacity: 1, offset: 0.7 },
          { transform: `${origin}translate(${Math.cos(angle) * dist * 1.15}px, ${Math.sin(angle) * dist * 1.15 + 20}px) scale(.8) rotate(${rand(-200, 200)}deg)`, opacity: 0 },
        ], { duration: rand(700, 1000), easing: 'cubic-bezier(.15, .8, .3, 1)' });
      }
    } else if (style === 'fountain') {
      // 喷泉：往上喷，再掉下来
      const n = Math.round(rand(8, 12));
      for (let i = 0; i < n; i++) {
        const vx = rand(-150, 150);
        const peak = rand(120, 260);
        play(spawn(rand(26, 44)), [
          { transform: origin + 'scale(.3)', opacity: 1, easing: 'cubic-bezier(.1, .7, .3, 1)' },
          { transform: `${origin}translate(${vx * 0.55}px, ${-peak}px) scale(1.1) rotate(${rand(-90, 90)}deg)`, opacity: 1, offset: 0.42, easing: 'cubic-bezier(.6, 0, .9, .5)' },
          { transform: `${origin}translate(${vx}px, ${rand(120, 220)}px) scale(.9) rotate(${rand(-260, 260)}deg)`, opacity: 0 },
        ], { duration: rand(1000, 1400), delay: i * 22 });
      }
    } else if (style === 'stamp') {
      // 盖章：一个大表情砸下来
      play(spawn(rand(120, 160), one), [
        { transform: origin + 'scale(4) rotate(-34deg)', opacity: 0 },
        { transform: origin + 'scale(.82) rotate(8deg)', opacity: 1, offset: 0.3 },
        { transform: origin + 'scale(1.12) rotate(-5deg)', opacity: 1, offset: 0.44 },
        { transform: origin + 'scale(1) rotate(0deg)', opacity: 1, offset: 0.56 },
        { transform: origin + 'scale(1) rotate(0deg)', opacity: 1, offset: 0.82 },
        { transform: origin + 'scale(1.7) rotate(10deg)', opacity: 0 },
      ], { duration: 1100, easing: 'ease-out' });
    } else if (style === 'spiral') {
      // 螺旋甩出去
      const n = Math.round(rand(9, 13));
      const turn = Math.random() < 0.5 ? 1 : -1;
      for (let i = 0; i < n; i++) {
        const start = (Math.PI * 2 * i) / n;
        const frames = [];
        for (let s = 0; s <= 6; s++) {
          const t = s / 6;
          const angle = start + turn * t * Math.PI * 1.6;
          const radius = t * rand(150, 210);
          frames.push({
            transform: `${origin}translate(${Math.cos(angle) * radius}px, ${Math.sin(angle) * radius}px) scale(${0.4 + t * 0.9}) rotate(${turn * t * 360}deg)`,
            opacity: s === 6 ? 0 : 1,
          });
        }
        play(spawn(rand(24, 40)), frames, { duration: 1100, delay: i * 26, easing: 'cubic-bezier(.2, .7, .3, 1)' });
      }
    } else if (style === 'rocket') {
      // 一个大的冲上去，后面跟着一串小的
      const drift = rand(-60, 60);
      const lead = one;
      for (let i = 0; i < 6; i++) {
        const big = i === 0;
        play(spawn(big ? 76 : rand(20, 30), big ? lead : undefined), [
          { transform: origin + 'scale(.4)', opacity: 1 },
          { transform: `${origin}translate(${drift * 0.3 + rand(-14, 14)}px, -90px) scale(1) rotate(${rand(-20, 20)}deg)`, opacity: 1, offset: 0.3 },
          { transform: `${origin}translate(${drift + rand(-24, 24)}px, ${-rand(300, 380)}px) scale(${big ? 1.3 : 0.8}) rotate(${rand(-40, 40)}deg)`, opacity: 0 },
        ], { duration: 1050, delay: i * 70, easing: 'cubic-bezier(.4, 0, .2, 1)' });
      }
    } else {
      // 排成一队往右蹦
      const n = Math.round(rand(5, 8));
      for (let i = 0; i < n; i++) {
        const dx = 44 + i * 46;
        play(spawn(rand(28, 40)), [
          { transform: origin + 'scale(.3)', opacity: 1, easing: 'cubic-bezier(.2, .7, .4, 1)' },
          { transform: `${origin}translate(${dx * 0.5}px, -64px) scale(1.15) rotate(-18deg)`, opacity: 1, offset: 0.35, easing: 'cubic-bezier(.6, 0, .8, .4)' },
          { transform: `${origin}translate(${dx}px, 0px) scale(1.25, .8)`, opacity: 1, offset: 0.62 },
          { transform: `${origin}translate(${dx}px, -18px) scale(1) rotate(10deg)`, opacity: 1, offset: 0.78 },
          { transform: `${origin}translate(${dx}px, 0px) scale(1)`, opacity: 0 },
        ], { duration: 1000, delay: i * 65 });
      }
    }
  }

  /* ---------- 国际主义：参考线与信息条开关 ---------- */

  async toggleGuides() {
    this.settings.guides = !this.settings.guides;
    this.syncBody();
    await this.saveData(this.settings);
    if (this.settings.skin !== 'swiss') new Notice(t('noticeSwissGuidesOnly'));
  }

  async togglePoster() {
    this.settings.poster = !this.settings.poster;
    this.refreshPlates();
    await this.saveData(this.settings);
    if (this.settings.skin !== 'swiss') new Notice(t('noticeSwissPosterOnly'));
  }

  /* ---------- 鼠标跟随 ---------- */

  onPointerMove(evt) {
    const skin = this.settings.skin;
    if (this.weather) {
      this.weather.ptr.x = evt.clientX / window.innerWidth;
      this.weather.ptr.y = evt.clientY / window.innerHeight;
    }
    if (skin !== 'swiss' && skin !== 'glass') return;
    const p = this.pointer;
    p.x = evt.clientX;
    p.y = evt.clientY;
    p.target = evt.target;
    if (p.raf) return;
    p.raf = requestAnimationFrame(() => {
      p.raf = 0;
      this.onPointerFrame();
    });
  }

  onPointerFrame() {
    const p = this.pointer;
    const skin = this.settings.skin;
    if (skin === 'glass') {
      this.glowEl.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
      this.glowEl.classList.add('is-on');
      return;
    }
    if (skin !== 'swiss') return;
    if (this.settings.guides) {
      this.guideH.style.transform = `translateY(${p.y}px)`;
      this.guideV.style.transform = `translateX(${p.x}px)`;
      const pad = (n) => String(Math.round(n)).padStart(4, '0');
      if (this.readoutEl) this.readoutEl.setText(`X ${pad(p.x)}  Y ${pad(p.y)}`);
    }
    const leaf = p.target && typeof p.target.closest === 'function' ? p.target.closest('.workspace-leaf-content') : null;
    if (!leaf) return;
    const rect = leaf.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = clamp01((p.x - rect.left) / rect.width).toFixed(3);
    const py = clamp01((p.y - rect.top) / rect.height).toFixed(3);
    // 信息条里的构成和空白处的几何图形都跟着鼠标转
    const targets = [leaf.querySelector('.skin-deco')];
    if (this.settings.poster) targets.push(leaf.querySelector(':scope > .swiss-plate'));
    for (const el of targets) {
      if (!el) continue;
      el.style.setProperty('--px', px);
      el.style.setProperty('--py', py);
    }
  }

  /* ---------- 国际主义：笔记信息条 ---------- */

  refreshPlates() {
    try {
      const on = this.settings.skin === 'swiss' && !!this.settings.poster;
      if (!on) {
        for (const body of this.bodies()) body.querySelectorAll('.swiss-plate').forEach((el) => el.remove());
        return;
      }
      this.app.workspace.iterateAllLeaves((leaf) => {
        const view = leaf.view;
        if (!(view instanceof MarkdownView) || !view.file || !view.contentEl) return;
        const host = view.containerEl;
        if (!host || view.contentEl.parentElement !== host) return;
        let plate = host.querySelector(':scope > .swiss-plate');
        if (!plate) {
          plate = this.buildPlate(host.ownerDocument);
          host.insertBefore(plate, view.contentEl);
        }
        this.fillPlate(plate, view.file);
      });
    } catch (err) {
      console.error('[Skin Switcher] Failed to refresh note info bar', err);
    }
  }

  buildPlate(doc) {
    const plate = doc.createElement('div');
    plate.className = 'swiss-plate';

    const art = doc.createElement('div');
    art.className = 'swiss-plate-art';
    art.setAttribute('role', 'button');
    art.setAttribute('tabindex', '0');
    art.setAttribute('aria-label', t('ariaNextComposition'));
    const next = () => {
      const path = plate.dataset.path || '';
      this.artOffset.set(path, (this.artOffset.get(path) || 0) + 1);
      this.drawArt(plate, path);
    };
    art.addEventListener('click', next);
    art.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        next();
      }
    });
    plate.appendChild(art);

    const cells = [
      ['folder', t('plateFolder'), true],
      ['ctime', t('plateCreated'), false],
      ['mtime', t('plateModified'), false],
      ['words', t('plateWords'), false],
      ['links', t('plateLinks'), false],
    ];
    for (const [key, label, wide] of cells) {
      const cell = doc.createElement('div');
      cell.className = 'swiss-plate-cell' + (wide ? ' mod-wide' : '');
      const k = doc.createElement('span');
      k.textContent = label;
      const v = doc.createElement('b');
      v.dataset.key = key;
      v.textContent = '—';
      cell.appendChild(k);
      cell.appendChild(v);
      plate.appendChild(cell);
    }
    return plate;
  }

  drawArt(plate, path) {
    const seed = hash(path);
    const variant = (seed + (this.artOffset.get(path) || 0)) % ART_VARIANTS;
    plate.style.setProperty('--seed', String(seed % 360));
    const art = plate.querySelector('.swiss-plate-art');
    if (art) {
      art.empty();
      appendSvgMarkup(art, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true">${artMarkup(variant)}</svg>`);
    }
  }

  fillPlate(plate, file) {
    const set = (key, value) => {
      const el = plate.querySelector(`b[data-key="${key}"]`);
      if (el && el.textContent !== value) {
        el.textContent = value;
        el.setAttribute('title', value);
      }
    };
    if (plate.dataset.path !== file.path) {
      plate.dataset.path = file.path;
      this.drawArt(plate, file.path);
      set('words', '…');
    }
    const stat = file.stat || {};
    const cache = this.app.metadataCache.getFileCache(file) || {};
    const folder = file.parent && file.parent.path && file.parent.path !== '/' ? file.parent.path : t('vaultRoot');
    const links = (cache.links ? cache.links.length : 0) + (cache.embeds ? cache.embeds.length : 0);
    set('folder', folder);
    set('ctime', fmtDate(stat.ctime));
    set('mtime', fmtDate(stat.mtime));
    set('links', String(links));

    const token = (this.readTokens.get(plate) || 0) + 1;
    this.readTokens.set(plate, token);
    this.app.vault
      .cachedRead(file)
      .then((text) => {
        if (this.readTokens.get(plate) !== token) return;
        const body = text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
        set('words', body.replace(/\s+/g, '').length.toLocaleString('en-US'));
      })
      .catch(() => {});
  }
};
/* ART_SKINS_EXTENSION_V2: additive integration; original code above is unchanged. */
try {
  const artFactory = (() => { const module = { exports: {} };
/* Art skins extension v2.2.0. Compatible with host 0.3.0; no note reads/writes. */
(function (make) {
  module.exports = make();
})(function () {
  'use strict';
  /* Interactive canvas scenes for Kanso, Noise, and Aether skins. */
class ArtScene {
  constructor(owner, doc) {
    this.owner = owner; this.doc = doc; this.win = doc.defaultView;
    this.skin = owner.skin; this.alive = true; this.raf = 0; this.clock = 0; this.last = 0;
    this.ripples = []; this.pointer = { x: .7, y: .3 }; this.paused = false;
    this.game = -1; this.gameAge = 0; this.bag = []; this.mode = 'off';
    this.layer = doc.createElement('div'); this.layer.className = 'art-scene-layer';
    this.canvas = doc.createElement('canvas'); this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.className = 'art-world-canvas'; this.layer.append(this.canvas); doc.body.append(this.layer);
    this.ctx = this.canvas.getContext?.('2d') || null;
    // 2026-12-04 性能：尺寸变化合并到下一帧再量，避免一次拖动触发几十次画布重建
    this.resize = () => { if (this.rq || !this.alive) return; this.rq = this.win.requestAnimationFrame(() => { this.rq = 0; if (this.alive) this.measure(); }); };
    this.win.addEventListener?.('resize', this.resize);
    const Resize = this.win.ResizeObserver;
    if (Resize) { this.observer = new Resize(this.resize); this.observer.observe(doc.body); }
    if (this.skin === 'noise') this.buildArcade();
    this.measure();
  }
  measure() {
    const host = this.doc.querySelector?.('.workspace-split.mod-root') || this.doc.querySelector?.('.workspace') || this.doc.body;
    if (host !== this.host) { if (this.host) this.observer?.unobserve(this.host); this.host = host; this.observer?.observe(host); }
    const r = host.getBoundingClientRect();
    this.left = Math.max(0, r.left); this.top = Math.max(0, r.top);
    this.w = Math.max(1, Math.min(r.width || this.win.innerWidth, this.win.innerWidth - this.left));
    this.h = Math.max(1, Math.min(r.height || this.win.innerHeight, this.win.innerHeight - this.top));
    const box = this.left+','+this.top+','+this.w+','+this.h;
    if (box !== this.box) { this.box = box; Object.assign(this.layer.style, { left: this.left+'px', top: this.top+'px', width: this.w+'px', height: this.h+'px' }); }
    // 街机的全屏画布不画东西（只画右侧小屏），给 1×1 省内存；其余两款尺寸没变就不重建画布
    // 2026-12-04 第二次：画布分辨率上限从 1.5 倍降到 1 倍（4K 屏上一张全屏画布从约 32MB 降到约 14MB 显存）
    const dpr = this.skin === 'noise' ? 0 : 1;
    const cw = dpr ? Math.round(this.w*dpr) : 1, ch = dpr ? Math.round(this.h*dpr) : 1;
    if (this.canvas.width !== cw || this.canvas.height !== ch) { this.canvas.width = cw; this.canvas.height = ch; }
    if (dpr) this.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.draw();
  }
  configure(mode, ambient, panel) {
    // 2026-12-04 性能：sync() 在每次布局变化、切笔记时都会调到这里；设置没变就只补画一帧，不停表、不重量尺寸
    const key = mode+'|'+ambient+'|'+panel+'|'+this.doc.hidden;
    if (key === this.cfg) { if (this.host && !this.host.isConnected) this.measure(); else if (!this.raf) this.draw(); this.wake(); return; }
    this.cfg = key;
    this.mode = mode; this.ambient = ambient;
    this.layer.dataset.motion = mode;
    if (this.dock) this.dock.hidden = !panel;
    if (mode === 'off' || this.doc.hidden) this.ripples = [];
    this.stop(); this.measure(); this.wake();
  }
  stop() { if (this.raf) this.win.cancelAnimationFrame(this.raf); this.raf = 0; this.last = 0; }
  moving() { return this.alive && !this.doc.hidden && this.mode !== 'off' && (this.ripples.length || this.spin > .01 || (this.mode === 'full' && this.ambient && !this.paused && !this.dock?.hidden)); }
  wake() {
    if (!this.ctx || this.raf || !this.moving()) return;
    this.raf = this.win.requestAnimationFrame(t => this.frame(t));
  }
  frame(t) {
    this.raf = 0;
    if (!this.moving()) return;
    const dt = this.last ? Math.min((t-this.last)/1000, .08) : 0;
    // 2026-12-04 性能：涟漪/转盘 45 帧，平时的缓慢环境动效 15–20 帧，窗口没在前台时 6 帧
    const away = typeof this.doc.hasFocus === 'function' && !this.doc.hasFocus();
    const frameStep = this.ripples.length || this.spin > .05 ? 1/45 : away ? 1/6 : this.skin === 'aether' ? 1/20 : 1/15;
    if (this.last && dt < frameStep-.001) { this.wake(); return; }
    this.last = t; this.clock += dt;
    for (const p of this.ripples) p.age += dt;
    this.ripples = this.ripples.filter(p => p.age < 3.2);
    if (this.skin === 'noise' && !this.paused && this.mode === 'full' && this.ambient) {
      this.gameAge += dt; if (this.gameAge > 11) this.nextGame();
    }
    this.draw(); this.wake();
  }
  pulse(x, y, rich = true) {
    if (this.mode === 'off' || this.doc.hidden) return;
    if (this.skin === 'aether') this.spin = Math.min(1.5, (this.spin || 0) + (rich ? 1 : .7));
    this.ripples.push({ x: Math.max(0,Math.min(this.w,x-this.left)), y: Math.max(0,Math.min(this.h,y-this.top)), age: 0, rich });
    if (this.ripples.length > 4) this.ripples.shift();
    this.wake();
  }
  point(x, y) { this.pointer = { x: (x-this.left)/this.w, y: (y-this.top)/this.h }; }
  path(points, alpha, width = 1, closed = false) {
    const c=this.ctx; c.globalAlpha=alpha; c.lineWidth=width; c.beginPath();
    points.forEach((p,i)=> i ? c.lineTo(p[0],p[1]) : c.moveTo(p[0],p[1]));
    if (closed) c.closePath(); c.stroke();
  }
  circle(x,y,r,alpha,width=1) { const c=this.ctx; c.globalAlpha=alpha;c.lineWidth=width;c.beginPath();c.arc(x,y,Math.max(0,r),0,Math.PI*2);c.stroke(); }
  draw() {
    if (!this.ctx || !this.alive) return;
    if (this.skin==='noise') { this.arcade(); return; }
    const c=this.ctx, w=this.w, h=this.h, t=this.clock;
    c.clearRect(0,0,w,h); c.save();
    const dark=this.doc.body.classList.contains('theme-dark');
    const variant=Number(this.doc.body.dataset.artScene || 0);
    c.strokeStyle=this.doc.body.style.getPropertyValue(this.skin==='kanso'?'--text-normal':'--interactive-accent')||'#888';
    if (this.skin==='kanso') this.garden(w,h,t);
    if (this.skin==='aether') this.temple(w,h,t);
    c.restore();
  }
  garden(w,h,t) {
    const c=this.ctx, full=this.mode==='full', edge=Math.max(w,h);
    // Vector branches: deterministic shapes, no per-frame random noise or blur filter.
    const energy=this.ripples.reduce((n,p)=>n+Math.sin(p.age*5)*Math.exp(-p.age*1.3),0);
    const m=Number(this.doc.body.dataset.artMotif||0), cut=Number(this.doc.body.dataset.artCut||0);
    const vx=w*[.8,.84,.76][cut%3], hy=h*[.6,.68,.54][cut%3], sway=Math.sin(t*.3)*2+energy*6;
    c.fillStyle=c.strokeStyle;
    // 版式分割：一竖一横，像障子的桟；右上题字，右下置物
    this.path([[vx,0],[vx,h]],.26,1); this.path([[vx,hy],[w,hy]],.26,1);
    this.path([[vx+7,0],[vx+7,hy-7],[w,hy-7]],.1,.6); this.path([[0,h*.95],[vx,h*.95]],.12,.7);
    const pw=w-vx, ph=h-hy, bx=vx+pw*.5, by=hy+ph*.56, s=Math.min(pw,ph)*.34;
    c.globalAlpha=.13; c.font='300 '+Math.round(Math.min(pw*.42,hy*.2))+'px "Songti SC","SimSun","Noto Serif CJK SC",serif'; c.textAlign='center';
    ['侘寂','山水','一期'][m%3].split('').forEach((ch,k)=>c.fillText(ch,bx,hy*.34+k*Math.min(pw*.5,hy*.24)));
    c.globalAlpha=.85; c.fillStyle=this.doc.body.style.getPropertyValue('--interactive-accent')||c.strokeStyle; c.fillRect(bx-pw*.2,hy*.34+Math.min(pw*.5,hy*.24)*1.25,pw*.07,pw*.07);
    if(m%3===0){ // 町屋：屋檐、障子、缘侧、踏石
      this.path([[bx-s*1.35,by-s*.28],[bx,by-s*.95],[bx+s*1.35,by-s*.28]],.34,1.5);
      this.path([[bx-s*1.5,by-s*.2],[bx+s*1.5,by-s*.2]],.3,2.2);
      this.path([[bx-s,by-s*.2],[bx-s,by+s*.55],[bx+s,by+s*.55],[bx+s,by-s*.2]],.24,1);
      for(let k=1;k<6;k++) this.path([[bx-s+k*s/3,by-s*.2],[bx-s+k*s/3,by+s*.55]],k===3?.24:.12,.7);
      for(let k=1;k<3;k++) this.path([[bx-s,by-s*.2+k*s*.25],[bx+s,by-s*.2+k*s*.25]],.12,.7);
      this.path([[vx+pw*.08,by+s*.68],[w-pw*.08,by+s*.68]],.28,1.4);
      for(let k=0;k<3;k++){c.globalAlpha=.16;c.beginPath();c.ellipse(bx-s*.9+k*s*.55,by+s*.92+k*3,s*.2,s*.07,0,0,Math.PI*2);c.fill();}
    } else if(m%3===1){ // 山水：三重远山、日轮、水纹
      for(let k=0;k<3;k++){const pts=[];for(let x=0;x<=24;x++){const u=x/24;pts.push([vx+pw*u,by+s*(.35-k*.3)-s*(.5+k*.18)*Math.abs(Math.sin(u*Math.PI*(1.1+k*.7)+k*1.3))*(1-.5*Math.abs(u-.5))]);}
        c.globalAlpha=.05+k*.02;c.beginPath();pts.forEach((q,n)=>n?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.lineTo(w,h);c.lineTo(vx,h);c.fill();this.path(pts,.3-k*.07,1.2-k*.2);}
      c.globalAlpha=.3;c.beginPath();c.arc(bx+s*.7,by-s*1.05,s*.2,0,Math.PI*2);c.fill();
      for(let k=0;k<5;k++){const y=by+s*.7+k*s*.14,o=Math.sin(t*.5+k)*s*.2;this.path([[bx-s*(1-k*.12)+o,y],[bx+s*(.6-k*.08)+o,y]],.2-k*.03,.8);}
    } else { // 器物：金缮茶碗、瓶中一枝
      c.globalAlpha=.3;c.lineWidth=1.5;c.beginPath();c.ellipse(bx-s*.35,by+s*.1,s*.62,s*.16,0,0,Math.PI*2);c.stroke();
      c.beginPath();c.moveTo(bx-s*.97,by+s*.1);c.bezierCurveTo(bx-s*.9,by+s*.8,bx+s*.2,by+s*.8,bx+s*.27,by+s*.1);c.stroke();
      this.path([[bx-s*.55,by+s*.62],[bx-s*.15,by+s*.62]],.3,1.5);
      this.path([[bx-s*.6,by+s*.2],[bx-s*.45,by+s*.36],[bx-s*.52,by+s*.5],[bx-s*.3,by+s*.6]],.55,1.3);
      c.globalAlpha=.3;c.beginPath();c.moveTo(bx+s*.62,by+s*.62);c.bezierCurveTo(bx+s*.4,by+s*.2,bx+s*.66,by-s*.05,bx+s*.7,by-s*.3);c.lineTo(bx+s*.86,by-s*.3);c.bezierCurveTo(bx+s*.9,by-s*.05,bx+s*1.16,by+s*.2,bx+s*.94,by+s*.62);c.closePath();c.stroke();
      const tip=[bx+s*.35+sway*2,by-s*1.25];this.path([[bx+s*.78,by-s*.3],[bx+s*.7,by-s*.8],tip],.34,1.1);this.path([[bx+s*.7,by-s*.8],[bx+s*1.05+sway,by-s*1.05]],.28,.9);
      [[tip[0],tip[1]],[bx+s*1.05+sway,by-s*1.05],[bx+s*.6+sway,by-s*1.0]].forEach(q=>{c.globalAlpha=.5;c.beginPath();c.arc(q[0],q[1],s*.045,0,Math.PI*2);c.fill();});
      this.path([[vx+pw*.08,by+s*.68],[w-pw*.08,by+s*.68]],.26,1.2);
    }
    // Each wave traverses the main viewport; secondary fine rings retain contour detail.
    for(const p of this.ripples) {
      const q=p.age/3.2, radius=Math.hypot(w,h)*(1-Math.pow(1-q,2));
      const fade=Math.pow(1-q,1.8)*(full?.26:.14);
      for(let i=0;i<(full?5:2);i++) {
        const r=radius-i*18; if(r<0)continue;
        this.circle(p.x,p.y,r,fade*(1-i*.15),i===0?1.7:.75);
        this.circle(p.x+2,p.y-1,r+3,fade*.28,.6);
      }
    }
    // Quiet contour in the margin establishes water even while idle.
    if(full && this.ambient) for(let i=0;i<3;i++) this.circle(w*.93,h*.18,edge*(.1+i*.055)+Math.sin(t*.3+i)*7,.035,.7);
  }
  temple(w,h,t) {
    const c=this.ctx, cx=w*.74+(this.pointer.x-.5)*9, cy=h*.38+(this.pointer.y-.5)*8;
    const r=Math.min(w,h)*.35, breathe=.09+(.5+.5*Math.sin(t*.55))*.09;
    const resonance=this.ripples.reduce((v,p)=>v+Math.sin(p.age*3)*Math.exp(-p.age),0);
    // Architectural cuts span the canvas, leaving the reading column calm.
    c.setLineDash([]);
    { // 线的构成：层叠尖拱、竖向光束、自顶点散开的细线
      const cut=Number(this.doc.body.dataset.artCut||0), ax=w*[.1,.16,.06][cut%3], bx2=w*[.56,.62,.5][cut%3], mx=(ax+bx2)/2;
      for(let k=0;k<4;k++){const d=k*Math.min(w,h)*.022;c.globalAlpha=.2-k*.04;c.lineWidth=k?.6:1;c.beginPath();c.moveTo(ax+d,h);c.lineTo(ax+d,h*.34);c.quadraticCurveTo(ax+d,h*.1+d,mx,h*.035+d);c.quadraticCurveTo(bx2-d,h*.1+d,bx2-d,h*.34);c.lineTo(bx2-d,h);c.stroke();}
      for(let k=0;k<7;k++){const x=w*.012+k*5;this.path([[x,0],[x,h]],.16-k*.018,.6);this.path([[w-x,0],[w-x,h]],.1-k*.012,.6);}
      for(let k=-8;k<=8;k++) this.path([[mx,h*.035],[mx+k*w*.06,h]],.03+(Math.sin(t*.4+k)*.5+.5)*.035,.5);
      this.path([[0,h*.035],[w,h*.035]],.14,.6);this.path([[0,h*.965],[w,h*.965]],.14,.6);
    }
    this.path([[w*.06,0],[w*.06,h*.82],[w*.2,h*.96],[w,h*.96]],.12);
    this.path([[w*.58,0],[w*.58,h*.13],[w*.94,h*.49],[w*.94,h]],.1);
    this.path([[0,h*.14],[w*.27,h*.14],[w*.4,0]],.11);
    // 钟表和穹顶一样的圆环：平时缓慢呼吸；点一下就转起来，各环快慢、方向不同，并且忽远忽近、带倾角
    const dt=Math.min(.1,Math.max(0,t-(this.lt??t))); this.lt=t;
    this.spin=Math.max(0,(this.spin||0)-dt*.17);
    const e0=Math.min(1,this.spin), e=e0*e0*(3-2*e0);
    this.rot=this.rot||[0,0,0,0,0,0,0,0];
    for(let k=0;k<8;k++) this.rot[k]+=dt*(.018+e*(.45+k*.3))*(k%2?-1:1);
    this.flow=(this.flow||0)+dt*(16+e*90);
    c.fillStyle=c.strokeStyle;
    const dial=(x,y,R,o,rich)=>{
      c.save(); c.translate(x,y);
      const rings=rich?6:3;
      for(let ring=0;ring<rings;ring++){
        const z=1+e*.4*Math.sin(t*(.8+ring*.27)+ring*1.9+o);
        const radius=Math.max(0,R*(.34+ring*(rich?.17:.3))*z+resonance*6);
        const tilt=e*.9*Math.sin(t*.6+ring*1.1+o), ry=radius*Math.cos(tilt);
        c.save(); c.rotate(this.rot[(ring+o)%8]*(rich?1:1.6));
        c.setLineDash(ring%2?[2,8]:[]); c.lineDashOffset=-t*(ring+1)*2;
        c.globalAlpha=Math.min(.85,breathe*(1+e*2.4)*(.45+z*.55)); c.lineWidth=(ring===1?1.1:.65)*(1+e*Math.max(0,z-.7)*1.8);
        c.beginPath(); c.ellipse(0,0,radius,Math.abs(ry),0,0,Math.PI*2); c.stroke();
        c.setLineDash([]);
        if(ring%2===0){ const n=3+ring; for(let b=0;b<n;b++){ const a=b*Math.PI*2/n; c.beginPath(); c.arc(Math.cos(a)*radius,Math.sin(a)*ry,1.2+e*1.6,0,Math.PI*2); c.fill(); } }
        c.restore();
      }
      const zt=1+e*.22*Math.sin(t*1.1+o), ticks=rich?72:36;
      c.save(); c.rotate(this.rot[(6+o)%8]);
      c.globalAlpha=Math.min(.9,breathe*(1.4+e*2)); c.lineWidth=.75; c.beginPath(); // 刻度合成一条路径一次描边（原来 72 次）
      for(let i=0;i<ticks;i++){ const a=i*Math.PI*2/ticks, a1=R*zt*(i%6===0?.9:.96), a2=R*zt*1.015; c.moveTo(Math.cos(a)*a1,Math.sin(a)*a1); c.lineTo(Math.cos(a)*a2,Math.sin(a)*a2); }
      c.stroke();
      c.restore();
      const h1=t*.05+this.rot[(1+o)%8]*5, h2=t*.012-this.rot[(2+o)%8]*2.2, ha=Math.min(.9,breathe*(1.2+e*3));
      this.path([[0,0],[Math.cos(h1)*R*.7,Math.sin(h1)*R*.7]],ha,.9);
      this.path([[0,0],[Math.cos(h2)*R*.46,Math.sin(h2)*R*.46]],ha,1.5);
      c.globalAlpha=Math.min(.9,breathe*3+e*.5); c.beginPath(); c.arc(0,0,2.2+e*2,0,Math.PI*2); c.fill();
      if(e>.02){ const mer=rich?6:3; for(let k=0;k<mer;k++){ const ph=k*Math.PI/mer+this.rot[(3+o)%8]*1.4; c.globalAlpha=e*.3; c.lineWidth=.6; c.beginPath(); c.ellipse(0,0,Math.abs(Math.cos(ph))*R*.88,R*.88,0,0,Math.PI*2); c.stroke(); } }
      c.restore();
    };
    dial(cx,cy,r,0,true);
    dial(w*.14+(this.pointer.x-.5)*5,h*.8,r*.34,3,false);
    dial(w*.46,h*.1,r*.22,5,false);
    c.save(); c.translate(cx,cy);
    for(let k=0;k<2;k++) {
      const zz=1+e*.3*Math.sin(t*1.3+k*2.4);
      const points=Array.from({length:3},(_,i)=>{const a=i*Math.PI*2/3+this.rot[k?4:5]*1.3+k*Math.PI;return [Math.cos(a)*r*.78*zz,Math.sin(a)*r*.78*zz];});
      this.path(points,Math.min(.8,breathe*(1+e*1.5)),.85,true);
    }
    for(let i=0;i<12;i++) {
      const a=i*Math.PI/6+this.rot[7]*.6, reach=Math.hypot(w,h);
      c.setLineDash([3,11]); c.lineDashOffset=-this.flow-i*9;
      this.path([[Math.cos(a)*r*.22,Math.sin(a)*r*.22],[Math.cos(a)*reach,Math.sin(a)*reach]],.035+(Math.sin(t*.65-i)*.5+.5)*.07+Math.max(0,resonance)*.05+e*.1,.7);
    }
    c.setLineDash([]);
    for(let i=0;i<7;i++) {
      const a=i*2.399+this.rot[0]*(1.6+i*.35), radius=r*(.53+(i%3)*.22)*(1+e*.3*Math.sin(t*1.2+i)), x=Math.cos(a)*radius,y=Math.sin(a)*radius;
      this.path([[x-4,y],[x+4,y]],.3,.7);this.path([[x,y-4],[x,y+4]],.3,.7);
      this.circle(x,y,7+e*3,breathe*.6,.6);
    }
    c.restore();
    for(const p of this.ripples) {
      const R2=p.age*Math.max(w,h)*.45, al=(1-p.age/3.2)*.2;
      this.circle(p.x,p.y,R2,al,.9); this.circle(p.x,p.y,R2*.62,al*.7,.6); this.circle(p.x,p.y,R2*.3,al*.5,.6);
      for(let i=0;i<10;i++){ const a=i*Math.PI/5+p.age*1.4; this.path([[p.x+Math.cos(a)*R2*.66,p.y+Math.sin(a)*R2*.66],[p.x+Math.cos(a)*R2*.74,p.y+Math.sin(a)*R2*.74]],al*1.6,.8); }
    }
  }
  buildArcade() {
    const make=(tag,cls,text)=>{const e=this.doc.createElement(tag);e.className=cls;if(text)e.textContent=text;return e;};
    this.dock=make('section','art-arcade-dock');this.dock.setAttribute('aria-label',t('arcadeDockAria'));
    const heading=make('div','art-arcade-heading');this.caption=make('span','art-arcade-caption');
    this.next=make('button','art-arcade-next',t('arcadeNextBtn'));this.next.type='button';this.next.title=t('arcadeNextTitle');
    this.pause=make('button','art-arcade-pause',t('arcadePause'));this.pause.type='button';this.pause.setAttribute('aria-pressed','false');
    heading.append(this.caption,this.next,this.pause);
    this.screen=make('canvas','art-dot-screen');this.screen.width=384;this.screen.height=144;
    this.screen.setAttribute('role','img');this.screen.setAttribute('aria-label',t('arcadeScreenAria'));
    this.pixel=this.screen.getContext?.('2d') || null;
    this.dock.append(heading,this.screen);this.layer.append(this.dock);
    this.ticker=make('div','art-game-ticker');this.ticker.setAttribute('aria-label',t('arcadeTickerAria'));
    const text=t('arcadeTickerText');
    const track=make('div','art-ticker-track');track.append(make('span','',text));
    const duplicate=make('span','',text);duplicate.setAttribute('aria-hidden','true');track.append(duplicate);this.ticker.append(track);this.layer.append(this.ticker);
    this.onNext=()=>{this.nextGame();this.draw();};
    this.onPause=()=>{this.paused=!this.paused;this.pause.textContent=this.paused?t('arcadePlay'):t('arcadePause');this.pause.setAttribute('aria-pressed',String(this.paused));this.layer.classList.toggle('art-scene-paused',this.paused);this.stop();this.wake();};
    this.next.addEventListener('click',this.onNext);this.pause.addEventListener('click',this.onPause);this.nextGame();
  }
  nextGame() {
    if(!this.bag.length) {
      this.bag=[0,1,2,3,4,5];
      for(let i=5;i>0;i--) { const j=Math.floor(Math.random()*(i+1));[this.bag[i],this.bag[j]]=[this.bag[j],this.bag[i]]; }
      if(this.bag[this.bag.length-1]===this.game) [this.bag[0],this.bag[5]]=[this.bag[5],this.bag[0]];
    }
    this.game=this.bag.pop();this.gameAge=0;
    const name=t('arcadeGames')[this.game];
    this.caption.textContent='CH. 0'+(this.game+1)+' / '+name;this.screen.setAttribute('aria-label',name+t('arcadeScreenSuffix'));
  }
  arcade() {
    const c=this.pixel;if(!c)return;
    const t=this.gameAge;c.clearRect(0,0,384,144);
    const dot=(x,y,color='#dfff65')=>{c.fillStyle=color;c.fillRect(Math.round(x)*6+1,Math.round(y)*6+1,4,4);};
    const sprite=(rows,x,y,color)=>rows.forEach((row,j)=>[...row].forEach((v,i)=>{if(v!=='0'&&v!==' ')dot(x+i,y+j,color);}));
    if(!this.dots){ // 点阵底纹只画一次，之后每帧贴图（原来每帧 1536 次 fillRect）
      this.dots=this.doc.createElement('canvas');this.dots.width=384;this.dots.height=144;
      const d=this.dots.getContext?.('2d');if(d){d.fillStyle='#ffffff09';for(let y=0;y<24;y++)for(let x=0;x<64;x++)d.fillRect(x*6+2,y*6+2,1,1);}
    }
    c.drawImage(this.dots,0,0);
    if(this.game===0) {
      const rows=Math.floor(t*3)%2?['00100100','00011000','01111110','11011011','11111111','10100101','00100100']:['00100100','10011001','11111111','11011011','11111111','00100100','01011010'];
      for(let i=0;i<4;i++)sprite(rows,5+i*13+Math.sin(t)*2,4+Math.sin(t+i),'#dfff65');
      sprite(['00100','01110','11111'],29+Math.sin(t*1.4)*20,20,'#ff71d3');
      dot(31+Math.sin(t*1.4)*20,18-(t*9%14),'#80cfff');
    } else if(this.game===1) {
      for(let x=2;x<62;x++){dot(x,3,'#7c96e8');dot(x,21,'#7c96e8');if(x%4===0)dot(x,12,'#f5e7aa');}
      const x=(t*8)%54+2;
      sprite(Math.floor(t*5)%2?['01110','11100','11000','11100','01110']:['01110','11111','11111','11111','01110'],x,10,'#ffe05c');
      sprite(['01110','11111','10101','11111','10101'],(x+15)%58,10,'#ff73d2');
    } else if(this.game===2) {
      for(let x=18;x<46;x++)dot(x,22,'#91aaff');
      for(let i=0;i<7;i++)sprite(['11','11'],20+i*3,20-(i%3)*2,['#ff71d3','#dfff65','#80cfff'][i%3]);
      sprite(['111','010'],26+Math.floor(t/2)%4*3,Math.floor(t*5)%17,'#dfff65');
      sprite(['100','111'],36,Math.floor(t*5+8)%16,'#ff71d3');
    } else if(this.game===3) {
      for(let x=0;x<64;x++)dot(x,21,'#80cfff');
      const jump=Math.max(0,Math.sin(t*2.6))*7;
      sprite(['0110','0110','1111','0110','1010'],14,16-jump,'#dfff65');
      for(let i=0;i<3;i++)sprite(['111','101','111'],(62-t*9+i*21)%64,18,'#ff71d3');
      for(let i=0;i<4;i++)dot((62-t*5+i*16)%64,7,'#ffe898');
    } else if(this.game===4) {
      for(let y=1;y<23;y+=3)dot(32,y,'#7c96e8');
      const x=4+(1-Math.abs((t*.45%2)-1))*54,y=3+(1-Math.abs((t*.73%2)-1))*16;
      for(let j=0;j<5;j++){dot(3,Math.max(1,Math.min(18,y-2))+j,'#ff71d3');dot(60,Math.max(1,Math.min(18,20-y))+j,'#80cfff');}sprite(['11','11'],x,y,'#dfff65');
    } else {
      sprite(['0111111110','1100000011','1111111111','1000110001','1000110001','1111111111'],27,13,'#f6d97e');
      for(let i=0;i<9;i++){const a=i*2.4+t;dot(32+Math.cos(a)*(6+t%2*4),10+Math.sin(a)*6,['#ff71d3','#dfff65','#80cfff'][i%3]);}
      sprite(['00100','01110','11111','00100'],8+Math.sin(t)*2,8,'#80cfff');
    }
  }
  dispose() {
    this.alive=false;this.stop();if(this.rq)this.win.cancelAnimationFrame(this.rq);this.rq=0;this.dots=null;this.observer?.disconnect();this.win.removeEventListener?.('resize',this.resize);
    this.next?.removeEventListener('click',this.onNext);this.pause?.removeEventListener('click',this.onPause);
    this.dock?.remove();this.layer.remove();this.ripples=[];
  }
}

  const SKINS = {
    kanso: { icon: 'leaf' },
    noise: { icon: 'sparkles' },
    aether: { icon: 'orbit' },
  };
  const MODES = ['full', 'calm', 'off'];
  const ORBS = {
    kanso: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true"><circle class="k-frame" cx="50" cy="50" r="45"/><circle class="k-sun" cx="63" cy="39" r="14"/><g class="k-rake"><path d="M10 66Q30 58 50 66T90 66"/><path d="M16 76Q33 68 50 76T84 76"/><path d="M27 86Q39 80 50 86T73 86"/></g><g class="k-branch"><path d="M24 64C31 50 35 38 31 19M30 42L42 31M28 31L20 23"/><circle class="k-bud" cx="42" cy="31" r="2.6"/><circle class="k-bud" cx="20" cy="23" r="2.1"/><circle class="k-bud" cx="31" cy="19" r="2.3"/></g></svg>',
    noise: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true"><g class="art-pixels"><path d="M10 10h20v20H10zM70 10h20v20H70zM10 70h20v20H10zM70 70h20v20H70z"/><path d="M34 3h13v13H34zM53 84h13v13H53z"/></g></svg>',
    aether: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true"><g class="art-orbit art-orbit-outer"><circle cx="50" cy="50" r="43"/><path d="M50 2v11M50 87v11M2 50h11M87 50h11"/><circle class="art-star" cx="50" cy="7" r="3"/></g><g class="art-orbit art-orbit-inner"><ellipse cx="50" cy="50" rx="31" ry="16"/><ellipse cx="50" cy="50" rx="16" ry="31"/><circle class="art-star" cx="81" cy="50" r="2"/></g><path class="art-sigil" d="M50 25L66 50L50 75L34 50Z"/><circle class="art-core" cx="50" cy="50" r="5"/></svg>',
  };
  const getCopy = (skin) => [t('copy_' + skin + '_0'), t('copy_' + skin + '_1'), t('copy_' + skin + '_2')];
  const STICKERS = ['👾', '🪩', '⚡', '💿', '🛸', '🔥'];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  class ArtMotion {
    constructor(plugin) {
      this.plugin = plugin;
      this.alive = true;
      this.documents = new Map();
      this.animations = new Set();
      this.effects = new Set();
      this.timers = new Map();
      this.enterAnimations = new Set();
      this.screenAnimations = new Set();
      this.screen = null;
      this.viewTransition = null;
      this.transitionRoot = null;
      this.skin = null;
      this.lastBurst = 0;
      this.switchCount = {};
    }
    get settings() { return this.plugin.settings || {}; }
    mode(doc) {
      if (doc.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'off';
      return MODES.includes(this.settings.artMotion) ? this.settings.artMotion : 'full';
    }
    delay(ms) {
      return new Promise(resolve => {
        if (!this.alive) return resolve(false);
        const id = setTimeout(() => { this.timers.delete(id); resolve(this.alive); }, ms);
        this.timers.set(id, resolve);
      });
    }
    animate(el, frames, options, collection = this.animations) {
      if (!this.alive || typeof el.animate !== 'function' || this.mode(el.ownerDocument) === 'off') return Promise.resolve();
      const animation = el.animate(frames, options);
      collection.add(animation);
      return animation.finished.catch(() => {}).finally(() => collection.delete(animation));
    }
    cancel(collection) {
      for (const animation of collection) animation.cancel();
      collection.clear();
    }
    sync() {
      if (!this.alive) return;
      const skin = this.settings.skin;
      if (this.skin !== skin) { this.clearDocuments(); this.skin = skin; }
      if (!SKINS[skin]) return;
      const bodies = this.plugin.bodies();
      const docs = new Set(bodies.map(body => body.ownerDocument));
      for (const [doc, state] of this.documents) {
        if (!docs.has(doc) || doc.defaultView.closed) { this.detach(doc, state); this.documents.delete(doc); }
      }
      for (const doc of docs) {
        if (!this.documents.has(doc)) this.attach(doc);
        this.applyPreferences(doc);
      }
      const seen = new Set();
      this.plugin.app.workspace.iterateAllLeaves(leaf => {
        const view = leaf.view;
        if (!view || !view.contentEl || !view.containerEl || !view.file) return;
        if (typeof view.getViewType === 'function' && view.getViewType() !== 'markdown') return;
        const host = view.containerEl;
        const state = this.documents.get(host.ownerDocument);
        if (!state || view.contentEl.parentElement !== host) return;
        seen.add(host);
        if (this.settings.artPanel === false) { state.panels.get(host)?.remove(); state.panels.delete(host); return; }
        if (!state.panels.has(host)) {
          const panel = this.buildPanel(host.ownerDocument, skin);
          host.insertBefore(panel, view.contentEl);
          state.panels.set(host, panel);
        }
      });
      for (const state of this.documents.values()) {
        for (const [host, panel] of state.panels) {
          if (!seen.has(host) || !host.isConnected) { panel.remove(); state.panels.delete(host); }
        }
        if (state.scene?.dock) {
          const active = this.plugin.app.workspace.activeLeaf?.view?.containerEl;
          const panel = state.panels.get(active) || state.panels.values().next().value;
          if (panel && state.scene.dock.parentElement !== panel) panel.append(state.scene.dock);
        }
      }
    }
    applyPreferences(doc) {
      const mode = this.mode(doc);
      doc.body.dataset.artMotion = mode;
      doc.body.dataset.artScene = String(this.settings.artScenes?.[this.settings.skin] || 0);
      doc.body.classList.toggle('art-ambient-on', this.settings.artAmbient !== false && mode === 'full');
      doc.body.classList.toggle('art-paused', doc.hidden);
      this.documents.get(doc)?.scene?.configure(mode, this.settings.artAmbient !== false, this.settings.artPanel !== false);
      if (mode === 'off') {
        const state = this.documents.get(doc);
        if (state) this.resetHover(state);
        this.cancel(this.animations);
        this.cancel(this.enterAnimations);
        for (const effect of this.effects) effect.remove();
        this.effects.clear();
      }
    }
    attach(doc) {
      const state = { panels: new Map(), listeners: [], hover: null, raf: 0, event: null };
      this.documents.set(doc, state);
      state.scene = new ArtScene(this, doc);
      const on = (target, name, fn, opts) => {
        target.addEventListener(name, fn, opts);
        state.listeners.push(() => target.removeEventListener(name, fn, opts));
      };
      on(doc, 'pointermove', event => {
        if (!this.alive || event.pointerType === 'touch' || doc.hidden || this.mode(doc) === 'off') return;
        state.event = event;
        if (state.raf) return;
        state.raf = doc.defaultView.requestAnimationFrame(() => {
          state.raf = 0;
          if (this.alive) this.pointer(doc, state);
        });
      }, { passive: true });
      on(doc.documentElement, 'pointerleave', () => this.resetHover(state), { passive: true });
      on(doc, 'click', event => this.click(doc, event));
      on(doc, 'scroll', event => this.progress(state, event), { capture: true, passive: true });
      on(doc, 'visibilitychange', () => {
        this.applyPreferences(doc);
        if (doc.hidden) { this.resetHover(state); this.cancel(this.animations); this.cancel(this.enterAnimations); }
      });
      const media = doc.defaultView.matchMedia('(prefers-reduced-motion: reduce)');
      on(media, 'change', () => {
        this.applyPreferences(doc);
        if (media.matches) { this.viewTransition?.skipTransition(); this.cancel(this.screenAnimations); }
      });
    }
    detach(doc, state) {
      state.scene?.dispose();
      state.listeners.forEach(off => off());
      if (state.raf) doc.defaultView.cancelAnimationFrame(state.raf);
      this.resetHover(state);
      state.panels.forEach(panel => panel.remove());
      state.panels.clear();
      delete doc.body.dataset.artMotion;
      delete doc.body.dataset.artScene;
      doc.body.classList.remove('art-ambient-on', 'art-paused');
      doc.body.style.removeProperty('--art-pointer-x');
      doc.body.style.removeProperty('--art-pointer-y');
      const root = doc.querySelector('.workspace-split.mod-root');
      root?.style.removeProperty('--art-pointer-x'); root?.style.removeProperty('--art-pointer-y');
      state.px = state.py = undefined;
    }
    clearDocuments() {
      for (const [doc, state] of this.documents) this.detach(doc, state);
      this.documents.clear();
      this.cancel(this.animations);
      this.cancel(this.enterAnimations);
      for (const effect of this.effects) effect.remove();
      this.effects.clear();
    }
    resetHover(state) {
      if (!state.hover) return;
      state.hover.classList.remove('art-reactive');
      for (const key of ['--art-rx', '--art-ry', '--art-shine-x', '--art-shine-y']) state.hover.style.removeProperty(key);
      state.hover = null;
    }
    pointer(doc, state) {
      const evt = state.event;
      if (!evt || this.mode(doc) === 'off' || doc.hidden) return;
      state.scene?.point(evt.clientX, evt.clientY);
      // Keep Aether radial glow fixed at CSS default position to avoid GPU repaint spikes on pointermove.
      const target = evt.target?.closest?.('.art-orb, .callout, .workspace-tab-header, .markdown-preview-view img, .nav-file-title, .tag, .task-list-item-checkbox');
      if (target !== state.hover) this.resetHover(state);
      if (!target) return;
      state.hover = target;
      const box = target.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const x = clamp((evt.clientX - box.left) / box.width, 0, 1);
      const y = clamp((evt.clientY - box.top) / box.height, 0, 1);
      const strength = this.mode(doc) === 'calm' ? .5 : { kanso: 1, noise: 4, aether: 2.6 }[this.skin];
      target.classList.add('art-reactive');
      target.style.setProperty('--art-rx', ((.5 - y) * strength).toFixed(2) + 'deg');
      target.style.setProperty('--art-ry', ((x - .5) * strength).toFixed(2) + 'deg');
      target.style.setProperty('--art-shine-x', (x * 100).toFixed(1) + '%');
      target.style.setProperty('--art-shine-y', (y * 100).toFixed(1) + '%');
    }
    buildPanel(doc, skin) {
      const panel = doc.createElement('div');
      panel.className = 'art-panel';
      panel.dataset.variant = '0';
      const copy = doc.createElement('div'); copy.className = 'art-panel-copy';
      const lines = getCopy(skin);
      const eyebrow = doc.createElement('div'); eyebrow.className = 'art-panel-eyebrow'; eyebrow.textContent = lines[0];
      const title = doc.createElement('div'); title.className = 'art-panel-title'; title.textContent = lines[1];
      const hint = doc.createElement('div'); hint.className = 'art-panel-hint'; hint.textContent = lines[2];
      copy.append(eyebrow, title, hint);
      const orb = doc.createElement('button'); orb.type = 'button'; orb.className = 'art-orb';
      orb.setAttribute('aria-label', lines[2]); orb.setAttribute('title', lines[2]);
      appendSvgMarkup(orb, ORBS[skin]);
      if (skin === 'noise') {
        const sticker = doc.createElement('span');
        sticker.className = 'art-sticker';
        sticker.setAttribute('aria-hidden', 'true');
        sticker.textContent = '👾';
        orb.appendChild(sticker);
      }
      const rail = doc.createElement('div'); rail.className = 'art-reading-rail'; rail.setAttribute('aria-hidden', 'true');
      const bar = doc.createElement('div'); bar.className = 'art-reading-progress'; rail.append(bar);
      panel.append(copy, orb, rail);
      return panel;
    }
    progress(state, evt) {
      const scroll = evt.target;
      if (!scroll?.matches?.('.markdown-preview-view, .cm-scroller')) return;
      const host = scroll.closest('.workspace-leaf-content');
      const panel = state.panels.get(host);
      if (!panel) return;
      const max = scroll.scrollHeight - scroll.clientHeight;
      panel.style.setProperty('--art-reading', String(max > 0 ? clamp(scroll.scrollTop / max, 0, 1) : 1));
    }
    click(doc, evt) {
      if (!this.alive || !SKINS[this.skin] || doc.hidden) return;
      const orb = evt.target?.closest?.('.art-orb');
      if (orb) {
        const panel = orb.closest('.art-panel');
        const variant = (Number(panel.dataset.variant) + 1) % STICKERS.length;
        panel.dataset.variant = String(variant);
        const sticker = orb.querySelector('.art-sticker');
        if (sticker) sticker.textContent = STICKERS[variant];
        if (this.mode(doc) === 'off') return;
        const rect = orb.getBoundingClientRect();
        this.burst(doc, rect.left + rect.width / 2, rect.top + rect.height / 2, true);
        this.animate(orb, [{ transform: 'scale(.9)' }, { transform: 'scale(1.08)', offset: .45 }, { transform: 'scale(1)' }], { duration: 620, easing: 'cubic-bezier(.2,.8,.2,1)' });
        return;
      }
      if (this.mode(doc) === 'off') return;
      const checkbox = evt.target?.closest?.('input.task-list-item-checkbox');
      if (checkbox && checkbox.checked) {
        const r = checkbox.getBoundingClientRect(); this.burst(doc, r.left + r.width / 2, r.top + r.height / 2, true);
        const row = checkbox.closest('.task-list-item, .HyperMD-task-line, .task-row') || checkbox;
        const frames = this.skin === 'noise'
          ? [{ transform:'translateX(-5px)', filter:'brightness(1.5)' }, { transform:'translateX(5px)', offset:.2 }, { transform:'translateX(-2px)', offset:.45 }, { transform:'none', filter:'brightness(1)' }]
          : [{ backgroundColor: this.skin === 'kanso' ? '#82946533' : '#a2c9fa44', transform:'translateX(0)' }, { transform:'translateX(7px)', offset:.3 }, { backgroundColor:'transparent', transform:'translateX(0)' }];
        this.animate(row, frames, { duration: this.mode(doc)==='calm'?300:850, easing:'cubic-bezier(.16,1,.3,1)' });
        this.animate(checkbox,[{transform:'scale(.65) rotate(-15deg)'},{transform:'scale(1.35) rotate(8deg)',offset:.4},{transform:'none'}],{duration:550,easing:'cubic-bezier(.16,1,.3,1)'});
        return;
      }
      const control = evt.target?.closest?.('.nav-file-title, .workspace-tab-header, .tag, button, .clickable-icon');
      if (evt.button > 0) return;
      if (!control) {
        if ((this.skin === 'kanso' || this.skin === 'aether') && evt.target?.closest?.('.workspace')) this.documents.get(doc)?.scene?.pulse(evt.clientX,evt.clientY,false);
        return;
      }
      const r = control.getBoundingClientRect();
      this.burst(doc, evt.detail ? evt.clientX : r.left + r.width / 2, evt.detail ? evt.clientY : r.top + r.height / 2, false);
    }
    burst(doc, x, y, rich) {
      if (this.mode(doc) === 'off' || !this.alive) return;
      const now = Date.now();
      if (now - this.lastBurst < 110 || this.effects.size > 45) return;
      this.lastBurst = now;
      this.documents.get(doc)?.scene?.pulse(x,y,rich);
      if (this.skin === 'kanso') return;
      const full = rich && this.mode(doc) === 'full';
      const count = this.skin === 'noise' ? (full ? 9 : 3) : (full ? 3 : 1);
      for (let i = 0; i < count; i++) {
        const el = doc.createElement('span');
        el.className = 'art-particle art-particle-' + this.skin;
        el.setAttribute('aria-hidden', 'true');
        el.style.left = x + 'px'; el.style.top = y + 'px';
        this.effects.add(el); doc.body.append(el);
        let frames;
        if (this.skin === 'noise') {
          el.textContent = full && i % 3 === 0 ? STICKERS[i % STICKERS.length] : '';
          const angle = i * 2.39996;
          const distance = full ? 45 + (i % 4) * 15 : 22;
          el.style.setProperty('--art-particle-color', ['#dfff4c', '#ff5ed0', '#71a0ff'][i % 3]);
          frames = [{ transform: 'translate(-50%,-50%) scale(.35)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(angle) * distance}px),calc(-50% + ${Math.sin(angle) * distance - 12}px)) rotate(${i * 38}deg) scale(.8)`, opacity: 0 }];
        } else {
          frames = [{ transform: 'translate(-50%,-50%) scale(.15)', opacity: .65 }, { transform: `translate(-50%,-50%) scale(${full ? 2.4 + i * .3 : 1.2})`, opacity: 0 }];
        }
        this.animate(el, frames, { duration: this.skin === 'noise' ? 700 : 1000, delay: this.skin === 'noise' ? i * 12 : i * 100, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'both' }).finally(() => { el.remove(); this.effects.delete(el); });
      }
    }
    enter(view) {
      if (!this.alive || !view?.contentEl || !SKINS[this.settings.skin]) return;
      const el = view.contentEl;
      const doc = el.ownerDocument;
      const mode = this.mode(doc);
      if (mode === 'off' || doc.hidden) return;
      // file-open can precede Markdown rendering; animate the content viewport too,
      // so both editing and reading modes have an unmistakable entrance.
      this.cancel(this.enterAnimations);
      this.sync();
      const scene=this.documents.get(doc)?.scene;
      if(scene) scene.pulse(scene.left+scene.w*.65,scene.top+scene.h*.3,true);
      // 2026-12-04 性能：主插件的切换笔记转场正在放时，不再叠一层入场动画（两层同时裁切整块笔记很吃力）
      if (doc.documentElement.dataset.skinNote || doc.documentElement.dataset.artTransition) return;
      const skin = this.settings.skin;
      const mainFrames = mode === 'calm' ? [{opacity:.25},{opacity:1}] : {
        kanso:[{opacity:0,transform:'translateY(38px)',clipPath:'inset(0 0 82% 0)'},{opacity:1,transform:'translateY(8px)',clipPath:'inset(0 0 0 0)',offset:.65},{opacity:1,transform:'none',clipPath:'inset(0 0 0 0)'}],
        noise:[{opacity:0,transform:'translateX(-36px) skewX(-3deg)',clipPath:'inset(0 75% 0 0)'},{opacity:1,transform:'translateX(8px) skewX(1deg)',clipPath:'inset(0 0 0 0)',offset:.5},{opacity:1,transform:'none',clipPath:'inset(0 0 0 0)'}],
        aether:[{opacity:0,transform:'translateY(24px) scale(.965)',clipPath:'inset(42% 8% 42% 8%)'},{opacity:1,transform:'translateY(4px) scale(.995)',clipPath:'inset(0 0 0 0)',offset:.7},{opacity:1,transform:'none',clipPath:'inset(0 0 0 0)'}]
      }[skin];
      this.animate(el,mainFrames,{duration:mode==='calm'?360:skin==='noise'?850:1150,easing:'cubic-bezier(.22,1,.36,1)'},this.enterAnimations);
      let elements = [...el.querySelectorAll('.markdown-preview-view .markdown-preview-sizer > div')].filter(node => {
        const r = node.getBoundingClientRect(); return r.height > 0 && r.bottom > 0 && r.top < doc.defaultView.innerHeight;
      }).slice(0, 10);
      const editing = !!el.querySelector('.cm-editor');
      if (!elements.length || editing) return;
      const duration = mode === 'calm' ? 260 : { kanso: 850, noise: 620, aether: 1000 }[skin];
      elements.forEach((node, i) => {
        let start = { opacity: 0 };
        if (mode === 'full') start.transform = skin === 'noise' ? 'translateX(-22px) rotate(-.7deg)' : 'translateY(28px)';
        this.animate(node, [start, { opacity: 1, transform: 'none' }], { duration, delay: i * (mode === 'full' ? 65 : 0), easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }, this.enterAnimations);
      });
    }
    async transition(id, evt, apply) {
      const doc = evt?.target?.ownerDocument || this.plugin.app.workspace.activeLeaf?.view?.containerEl?.ownerDocument || document;
      const root = doc.documentElement;
      let applied = false;
      const applyOnce = async () => {
        if (applied || !this.alive) return;
        await apply(); applied = true;
      };
      if (this.mode(doc) === 'off' || doc.hidden) { await applyOnce(); return; }
      if (!await this.delay(45)) return;
      this.transitionRoot = root;
      root.dataset.artTransition = id;
      root.dataset.artVariation = String((this.switchCount[id] || 0) % 2);
      this.switchCount[id] = (this.switchCount[id] || 0) + 1;
      const x = evt?.clientX > 0 ? evt.clientX : doc.defaultView.innerWidth / 2;
      const y = evt?.clientY > 0 ? evt.clientY : doc.defaultView.innerHeight / 2;
      root.style.setProperty('--art-switch-x', x + 'px');
      root.style.setProperty('--art-switch-y', y + 'px');
      root.style.setProperty('--art-switch-ms', this.mode(doc) === 'calm' ? '350ms' : '900ms');
      try {
        if (typeof doc.startViewTransition === 'function') {
          this.viewTransition = doc.startViewTransition(applyOnce);
          this.viewTransition.ready.catch(() => {});
          await this.viewTransition.finished;
        } else {
          await this.fallback(doc, id, applyOnce);
        }
      } catch (error) {
        if (!applied && this.alive) await applyOnce();
        else if (this.alive) console.warn('[Art skins] Transition skipped', error);
      } finally {
        this.clearTransition();
      }
    }
    async fallback(doc, id, apply) {
      const stage = doc.createElement('div'); stage.className = 'art-transition-screen'; stage.dataset.skin = id;
      stage.setAttribute('aria-hidden', 'true'); doc.body.append(stage); this.screen = stage;
      const count = id === 'noise' ? 24 : id === 'kanso' ? 4 : 1;
      const duration = this.mode(doc) === 'calm' ? 160 : 350;
      const pieces = [];
      for (let i = 0; i < count; i++) {
        const piece = doc.createElement('div'); piece.className = 'art-transition-piece'; piece.style.setProperty('--i', i);
        stage.append(piece); pieces.push(piece);
      }
      await Promise.all(pieces.map((piece, i) => this.animate(piece,
        [{ transform: id === 'aether' ? 'scale(0)' : 'scaleY(0)' }, { transform: 'scale(1)' }],
        { duration, delay: (i * 7 % 11) * 15, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' }, this.screenAnimations)));
      if (!this.alive) return;
      await apply();
      if (!await this.delay(50)) return;
      await Promise.all(pieces.map((piece, i) => this.animate(piece,
        [{ transform: 'scale(1)', opacity: 1 }, { transform: id === 'aether' ? 'scale(1.08)' : 'scaleX(0)', opacity: id === 'aether' ? 0 : 1 }],
        { duration: duration + 140, delay: (i * 5 % 9) * 16, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' }, this.screenAnimations)));
    }
    clearTransition() {
      this.viewTransition = null;
      this.cancel(this.screenAnimations);
      this.screen?.remove(); this.screen = null;
      if (this.transitionRoot) {
        delete this.transitionRoot.dataset.artTransition;
        delete this.transitionRoot.dataset.artVariation;
        for (const key of ['--art-switch-x', '--art-switch-y', '--art-switch-ms']) this.transitionRoot.style.removeProperty(key);
      }
      this.transitionRoot = null;
    }
    dispose() {
      this.alive = false;
      this.viewTransition?.skipTransition();
      this.clearTransition();
      this.clearDocuments();
      for (const [id, resolve] of this.timers) { clearTimeout(id); resolve(false); }
      this.timers.clear();
    }
  }

  function extend(Base, registry, api) {
    for (const id of Object.keys(SKINS)) {
      if (registry.SKINS[id]) throw new Error('Art skin ID already registered: ' + id);
    }
    for (const [id, skin] of Object.entries(SKINS)) {
      registry.SKINS[id] = skin;
      registry.SKIN_IDS.push(id);
      registry.SKIN_CLASSES.push('skin-' + id);
    }
    return class ArtSkinSwitcher extends Base {
      async onload() {
        this.artMotion = new ArtMotion(this);
        await super.onload();
        if (!MODES.includes(this.settings.artMotion)) this.settings.artMotion = 'full';
        if (typeof this.settings.artPanel !== 'boolean') this.settings.artPanel = true;
        if (typeof this.settings.artAmbient !== 'boolean') this.settings.artAmbient = true;
        if (!this.settings.artScenes || typeof this.settings.artScenes !== 'object') this.settings.artScenes = {};
        const sync = () => this.artMotion.sync();
        this.registerEvent(this.app.workspace.on('layout-change', sync));
        this.registerEvent(this.app.workspace.on('window-open', sync));
        this.registerEvent(this.app.workspace.on('active-leaf-change', () => {
          if (SKINS[this.settings.skin] && !this.switching) this.playEnter();
        }));
        this.addCommand({ id: 'art-motion-mode', name: t('cmdArtMotion'), callback: () => this.cycleArtMotion() });
        this.addCommand({ id: 'art-interactive-panel', name: t('cmdArtPanel'), callback: () => this.toggleArtPanel() });
        this.addCommand({ id: 'art-replay-enter', name: t('cmdArtReplay'), callback: () => this.playEnter() });
        this.artMotion.sync();
      }
      async applySkin(id) {
        if (this.artMotion && !this.artMotion.alive) return false;
        const result = await super.applySkin(id);
        this.artMotion?.sync();
        return result;
      }
      async setSkin(id, evt) {
        if (!SKINS[id]) return super.setSkin(id, evt);
        if (this.switching) return;
        if (id === this.settings.skin) { new api.Notice(t('noticeAlreadySkin', { skin: skinLabel(id) })); return; }
        this.switching = true;
        try {
          await this.artMotion.transition(id, evt, async () => {
            const changed = await this.applySkin(id);
            if (changed) await this.artMotion.delay(100);
          });
        } catch (error) {
          console.error('[Skin Switcher] Cannot switch art skin', error);
          new api.Notice(t('noticeArtSwitchFailed'));
        } finally { this.switching = false; }
        if (this.artMotion.alive) this.playEnter();
      }
      applyPalette() {
        if (!SKINS[this.settings?.skin]) return super.applyPalette();
        for (const body of this.bodies()) {
          for (const name of registry.INLINE_VARS || []) body.style.removeProperty(name);
        }
        this.artMotion?.sync();
      }
      nextPalette() {
        if (!SKINS[this.settings?.skin]) return super.nextPalette();
        return this.nextArtScene();
      }
      openCustom() {
        if (!SKINS[this.settings?.skin]) return super.openCustom();
        return super.openCustom();
      }
      async nextArtScene() {
        const id = this.settings.skin;
        if (!SKINS[id]) return;
        this.settings.artScenes ||= {};
        this.settings.artScenes[id] = ((this.settings.artScenes[id] || 0) + 1) % 3;
        this.artMotion.sync();
        await this.saveData(this.settings);
      }
      replayEnter() {
        if (!SKINS[this.settings?.skin]) return super.replayEnter();
        this.playEnter();
      }
      playEnter() {
        if (!SKINS[this.settings?.skin]) return super.replayEnter();
        if (!this.switching) this.artMotion?.enter(this.app.workspace.getActiveViewOfType(api.MarkdownView));
      }
      openMenu(evt) {
        if (!SKINS[this.settings.skin]) return super.openMenu(evt);
        const menu = new api.Menu();
        for (const id of registry.SKIN_IDS) {
          menu.addItem(item => item.setTitle(skinLabel(id)).setIcon(registry.SKINS[id].icon).setChecked(this.settings.skin === id).onClick(e => this.setSkin(id, e)));
        }
        menu.addSeparator();
        menu.addItem(item => item.setTitle(t('menuDisable')).setIcon('undo-2').onClick(e => this.setSkin('none', e)));
        menu.addSeparator();
        menu.addItem(item => item.setTitle(t('menuArtMotion', { mode: modeLabel(this.settings.artMotion) })).setIcon('activity').onClick(() => this.cycleArtMotion()));
        menu.addItem(item => item.setTitle(t('menuArtPanel')).setIcon('orbit').setChecked(this.settings.artPanel !== false).onClick(() => this.toggleArtPanel()));
        menu.addItem(item => item.setTitle(t('menuArtReplay')).setIcon('play').onClick(() => this.playEnter()));
        if (evt && typeof evt.clientX === 'number') menu.showAtMouseEvent(evt);
        else menu.showAtPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
      }
      async cycleArtMotion() {
        this.settings.artMotion = MODES[(MODES.indexOf(this.settings.artMotion) + 1) % MODES.length];
        this.artMotion.sync(); await this.saveData(this.settings);
        new api.Notice(t('noticeArtMotion', { mode: modeLabel(this.settings.artMotion) }));
      }
      async toggleArtPanel() {
        this.settings.artPanel = this.settings.artPanel === false;
        this.artMotion.sync(); await this.saveData(this.settings);
      }
      onunload() { this.artMotion?.dispose(); super.onunload(); }
    };
  }
  extend.ArtMotion = ArtMotion;
  extend.SKINS = SKINS;
  return extend;
});

return module.exports; })();
  module.exports = artFactory(module.exports, { SKINS, SKIN_IDS, SKIN_CLASSES, INLINE_VARS }, require('obsidian'));
} catch (error) {
  console.error('[Art skins] Extension could not load; original skins remain available.', error);
}

/* ART_SKINS_POLISH_V1 —— 新三款的配色、版式和随机转场（接在扩展后面；重新打包时请原样保留到文件结尾） */
;(() => {
  const Base = module.exports;
  const st = (n, e) => 'steps(' + n + ', ' + (e || 'end') + ')';
  const soft = 'cubic-bezier(.22, 1, .36, 1)';
  NOTE_FX.kanso = ['ink', 'shoji', 'mist'];
  NOTE_FX.noise = ['pixel', 'scan', 'warp', 'slide'];
  NOTE_FX.aether = ['ascend', 'halo', 'veil'];
  /* 2026-12-04 性能：转场里的模糊半径都调小了（整块笔记做大半径模糊最吃显卡），观感基本不变 */
  Object.assign(NOTE_VT, {
    ink: (c) => [
      ['old', { opacity: [1, 0], filter: ['blur(0px)', 'blur(4px)'] }, { duration: 500, easing: 'ease-in' }],
      ['new', { clipPath: [`circle(0px at ${c.x}px ${c.y}px)`, `circle(${Math.hypot(c.w, c.h)}px at ${c.x}px ${c.y}px)`], filter: ['blur(4px)', 'blur(0px)'] }, { duration: 1100, easing: soft }],
    ],
    shoji: () => [
      ['old', { clipPath: ['inset(0 0 0 0)', 'inset(0 0 0 100%)'] }, { duration: 760, easing: soft }],
      ['new', { transform: ['translateX(-28px)', 'translateX(0)'], opacity: [0, 1] }, { duration: 760, easing: soft }],
    ],
    mist: () => [
      ['old', { opacity: [1, 0], transform: ['translateY(0)', 'translateY(-10px)'] }, { duration: 600, easing: 'ease-in' }],
      ['new', { opacity: [0, 1], transform: ['translateY(18px)', 'translateY(0)'], filter: ['blur(3px)', 'blur(0px)'] }, { duration: 1000, delay: 200, easing: soft }],
    ],
    pixel: () => [
      ['old', { opacity: [1, 0] }, { duration: 260, easing: st(4) }],
      ['new', { clipPath: ['inset(0 0 100% 0)', 'inset(0 0 0 0)'] }, { duration: 520, easing: st(12) }],
    ],
    scan: () => [
      ['old', { transform: ['scaleY(1)', 'scaleY(.004)'], filter: ['brightness(1)', 'brightness(3)'] }, { duration: 240, easing: st(5) }],
      ['new', { transform: ['scaleY(.004)', 'scaleY(1)'], filter: ['brightness(3)', 'brightness(1)'] }, { duration: 300, delay: 240, easing: st(6) }],
    ],
    warp: (c) => [
      ['old', { clipPath: [`circle(${Math.hypot(c.w, c.h)}px at ${c.x}px ${c.y}px)`, `circle(0px at ${c.x}px ${c.y}px)`] }, { duration: 380, easing: st(8) }],
      ['new', { clipPath: [`circle(0px at ${c.x}px ${c.y}px)`, `circle(${Math.hypot(c.w, c.h)}px at ${c.x}px ${c.y}px)`] }, { duration: 420, delay: 380, easing: st(9) }],
    ],
    slide: () => [
      ['old', { transform: ['translateX(0)', 'translateX(-100%)'] }, { duration: 420, easing: st(7) }],
      ['new', { transform: ['translateX(100%)', 'translateX(0)'] }, { duration: 420, easing: st(7) }],
    ],
    ascend: () => [
      ['old', { opacity: [1, 0], transform: ['translateY(0)', 'translateY(-40px)'], filter: ['brightness(1)', 'brightness(1.5)'] }, { duration: 620, easing: 'ease-in' }],
      ['new', { opacity: [0, 1], transform: ['translateY(40px)', 'translateY(0)'] }, { duration: 900, delay: 160, easing: soft }],
    ],
    halo: (c) => [
      ['old', { opacity: [1, 0.2] }, { duration: 700 }],
      ['new', { clipPath: [`circle(0px at ${c.w / 2}px ${c.h * 0.3}px)`, `circle(${Math.hypot(c.w, c.h)}px at ${c.w / 2}px ${c.h * 0.3}px)`], filter: ['brightness(1.6)', 'brightness(1)'] }, { duration: 1000, easing: soft }],
    ],
    veil: () => [
      ['old', { opacity: [1, 0] }, { duration: 500 }],
      ['new', { clipPath: ['inset(0 50% 0 50%)', 'inset(0 0 0 0)'], opacity: [0.4, 1] }, { duration: 900, easing: soft }],
    ],
  });
  const R = (n) => Math.floor(Math.random() * n);
  /* 第四轮（2026-11-13）：街机的图形栏、侘寂右侧栏的烧痕 */
  const PX_ICONS = {
    heart: '01100110 11111111 11111111 11111111 01111110 00111100 00011000 00000000',
    sword: '00000011 00000111 00001110 10011100 11111000 01110000 11111000 11001100',
    shield: '11111111 11111111 11100111 11100111 11111111 01111110 00111100 00011000',
    key: '00111000 01101100 01101100 00111000 00010000 00011100 00010000 00011100',
    potion: '00111100 00011000 00011000 00111100 01111110 11111111 11111111 01111110',
    coin: '00111100 01111110 11100111 11101111 11101111 11100111 01111110 00111100',
    star: '00011000 00011000 11111111 01111110 00111100 01111110 01100110 11000011',
    skull: '01111110 11111111 10011001 10011001 11111111 01111110 01011010 01011010',
    bomb: '00000110 00001000 00111100 01111110 11111111 11111111 01111110 00111100',
    flag: '11111100 11111111 11111100 11000000 11000000 11000000 11000000 11000000',
    dpad: '00111100 00111100 11111111 11100111 11100111 11111111 00111100 00111100',
    bolt: '00001110 00011100 00111000 01111110 00011100 00111000 01110000 11000000',
    chest: '01111110 11111111 11111111 10011001 11111111 11011011 11111111 11111111',
    gem: '01111110 11011011 11111111 01111110 00111100 00011000 00000000 00000000',
  };
  const icoSvgEl = (doc, rows) => {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = doc.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 8 8');
    svg.setAttribute('shape-rendering', 'crispEdges');
    svg.setAttribute('aria-hidden', 'true');
    rows.split(' ').forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] !== '1') continue;
        let n = 1;
        while (row[x + n] === '1') n++;
        const rect = doc.createElementNS(NS, 'rect');
        rect.setAttribute('x', String(x));
        rect.setAttribute('y', String(y));
        rect.setAttribute('width', String(n));
        rect.setAttribute('height', '1');
        svg.appendChild(rect);
        x += n - 1;
      }
    });
    return svg;
  };
  const pxState = (p) => p._px || (p._px = { hp: 2 + R(4), coin: R(100), lv: 1 + R(20), atk: 1 + R(9), def: 1 + R(9), st: [1 + R(8), 1 + R(4)] });
  const pxRender = (p) => {
    const doc = p.ownerDocument;
    const s = pxState(p);
    const big = p.querySelector('.px-big');
    if (big) {
      big.empty();
      const sm = doc.createElement('small');
      sm.textContent = t('pxStage');
      big.append(sm, doc.createTextNode(s.st[0] + '-' + s.st[1]));
    }
    const stat = p.querySelector('.px-stat');
    if (stat) {
      stat.empty();
      const hp = doc.createElement('span');
      hp.className = 'px-hp';
      hp.append(doc.createTextNode('♥'.repeat(s.hp)));
      const emptyHp = doc.createElement('u');
      emptyHp.textContent = '♥'.repeat(Math.max(0, 5 - s.hp));
      hp.append(emptyHp);
      const coin = doc.createElement('span');
      coin.className = 'px-coin';
      coin.textContent = '● ×' + String(s.coin).padStart(2, '0');
      const lv = doc.createElement('span');
      lv.className = 'px-lv';
      lv.textContent = 'LV ' + s.lv;
      const atk = doc.createElement('span');
      atk.textContent = 'ATK ' + s.atk;
      const def = doc.createElement('span');
      def.textContent = 'DEF ' + s.def;
      stat.append(hp, coin, lv, atk, def);
    }
  };
  const pxColumn = (p, fresh) => {
    const doc = p.ownerDocument;
    if (!p.querySelector('.px-big')) {
      const deco = doc.createElement('div');
      deco.className = 'px-deco';
      deco.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < 4; i++) deco.appendChild(doc.createElement('i'));
      p.prepend(deco);
      const big = doc.createElement('div'); big.className = 'px-big';
      const icons = doc.createElement('div'); icons.className = 'px-icons';
      const stat = doc.createElement('div'); stat.className = 'px-stat';
      p.append(big, icons, stat);
      fresh = true;
    }
    if (!fresh) return;
    const names = Object.keys(PX_ICONS).sort(() => Math.random() - 0.5).slice(0, 12);
    const iconsEl = p.querySelector('.px-icons');
    if (iconsEl) {
      iconsEl.empty();
      names.forEach((n, i) => {
        const btn = doc.createElement('button');
        btn.type = 'button';
        btn.className = 'px-ico';
        btn.dataset.ico = n;
        btn.style.animationDelay = '-' + (i * 0.17).toFixed(2) + 's';
        btn.appendChild(icoSvgEl(doc, PX_ICONS[n]));
        iconsEl.appendChild(btn);
      });
    }
    pxRender(p);
  };
  const pxSay = (el, text, bad) => {
    const r = el.getBoundingClientRect(), e = document.createElement('div');
    e.className = 'px-say' + (bad ? ' bad' : '');
    e.textContent = text;
    e.style.left = r.left + r.width / 2 + 'px';
    e.style.top = r.top + 'px';
    document.body.appendChild(e);
    const a = e.animate({ transform: ['translate(-50%,-20%)', 'translate(-50%,-190%)'], opacity: [1, 1, 0] }, { duration: 1300, easing: 'steps(10, end)' });
    a.onfinish = a.oncancel = () => e.remove();
  };
  /* Click interactive pixel icons to update RPG stats with visual feedback */
  const pxUse = (btn) => {
    const p = btn.closest('.art-panel');
    if (!p) return;
    const s = pxState(p), n = btn.dataset.ico, cap = (v) => Math.max(0, Math.min(5, v));
    let msg = '', bad = false, fx = 'px-flash';
    if (n === 'heart') { s.hp = cap(s.hp + 1); msg = 'HP +1'; }
    else if (n === 'potion') { s.hp = cap(s.hp + 2); msg = t('pxPotion'); }
    else if (n === 'sword') { s.atk += 3; msg = t('pxSword'); }
    else if (n === 'shield') { s.def += 2; msg = t('pxShield'); }
    else if (n === 'key') { s.st[1]++; if (s.st[1] > 4) { s.st[1] = 1; s.st[0]++; } msg = t('pxKey', { stage: s.st[0] + '-' + s.st[1] }); }
    else if (n === 'coin') { s.coin += 10; msg = t('pxCoin'); }
    else if (n === 'gem') { s.coin += 25; msg = t('pxGem'); }
    else if (n === 'chest') { const g = 5 + R(30); s.coin += g; msg = t('pxChest', { g }); }
    else if (n === 'star') { s.lv++; s.atk++; s.def++; msg = 'LEVEL UP! LV ' + s.lv; fx = 'px-rainbow'; }
    else if (n === 'bolt') { s.coin *= 2; msg = t('pxBolt'); fx = 'px-rainbow'; }
    else if (n === 'flag') { p._pxSave = JSON.stringify(s); msg = t('pxFlag'); }
    else if (n === 'dpad') { (p.querySelector('.art-arcade-next') || document.querySelector('.art-arcade-next'))?.click(); msg = t('pxDpad'); }
    else if (n === 'skull') { s.hp--; s.def = Math.max(0, s.def - 1); msg = t('pxSkull'); bad = true; fx = 'px-shake'; }
    else if (n === 'bomb') { s.hp -= 2; s.coin = Math.max(0, s.coin - 15); msg = t('pxBomb'); bad = true; fx = 'px-shake'; }
    while (s.coin > 99) { s.coin -= 100; s.hp = cap(s.hp + 1); msg += t('px1Up'); }
    if (s.hp <= 0) {
      if (p._pxSave) { Object.assign(s, JSON.parse(p._pxSave)); msg = t('pxLoadSave'); }
      else { s.hp = 3; s.coin = 0; msg = t('pxContinue'); }
      bad = true; fx = 'px-shake';
    }
    pxRender(p);
    pxSay(btn, msg, bad);
    p.classList.remove('px-flash', 'px-rainbow', 'px-shake');
    void p.offsetWidth;
    p.classList.add(fx);
    setTimeout(() => p.classList.remove(fx), 800);
  };
  module.exports = class extends Base {
    async onload() {
      await super.onload();
      this.registerEvent(this.app.workspace.on('file-open', () => this.polishTick()));
      this.registerDomEvent(document, 'scroll', (e) => {
        const el = e.target, bar = document.querySelector('.px-xp i');
        if (!bar || !el || !el.closest || !el.closest('.mod-root')) return;
        bar.style.width = Math.round(100 * el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight)) + '%';
      }, true);
      this.app.workspace.onLayoutReady(() => this.polishTick());
      const polishLayout = debounce(() => { if (!this.unloaded) this.polishDeco(false); }, 300);
      this.debouncers.push(polishLayout);
      this.registerEvent(this.app.workspace.on('layout-change', polishLayout));
      this.registerDomEvent(document, 'click', (e) => { const b = e.target && e.target.closest && e.target.closest('.px-ico'); if (b) pxUse(b); });
    }
    applySkin(...a) {
      const r = super.applySkin(...a);
      Promise.resolve(r).then(() => this.polishTick());
      return r;
    }
    /* 每换一篇笔记：换一种构图、分割位置，街机皮肤换一关 */
    polishTick() {
      const b = document.body;
      b.dataset.artMotif = String(R(3));
      b.dataset.artCut = String(R(3));
      b.dataset.artPaper = String(R(4));
      document.querySelectorAll('.px-hud').forEach((e) => e.remove());
      this.polishDeco(true);
    }
    /* 街机：给每个笔记旁的图形栏补上色块、图标、关卡数字；侘寂：右侧栏一角烧掉的纸 */
    polishDeco(fresh) {
      const skin = this.settings.skin;
      document.querySelectorAll('.kanso-burn').forEach((e) => e.remove()); // 烧痕改由样式表画，见 ROUND5
      if (skin === 'noise') document.querySelectorAll('.mod-root .art-panel').forEach((p) => pxColumn(p, fresh));
    }
    onunload() {
      document.querySelectorAll('.px-hud, .kanso-burn').forEach((e) => e.remove());
      delete document.body.dataset.artMotif; delete document.body.dataset.artCut; delete document.body.dataset.artPaper;
      super.onunload();
    }
  };
})();

/* ---- 润色层第二部分：新三款接入和原三款一样的配色系统（多套预设 + 自选颜色）、更多转场、勾选特效 ---- */
;(() => {
  const Base = module.exports;
  const ART = ['kanso', 'noise', 'aether'];
  const P = (id, paper, ink, a, b) => ({ id, paper, ink, a, b });
  PALETTES.kanso = [
    P('su', '#f7f4ed', '#191917', '#d9482b', '#1f3a5f'), P('kiri', '#eef1f0', '#1f262b', '#2f6f9a', '#c2553a'),
    P('koke', '#f2f2e6', '#1d2218', '#5d7a2e', '#b06a2c'), P('sakura', '#f6efef', '#2a2224', '#b5495b', '#4a5d6b'),
    P('fuji', '#f2f0f7', '#211f2b', '#6a4c93', '#c08a2a'), P('sumi', '#1a1917', '#ece6d8', '#e8683c', '#8fb0c2'),
  ];
  PALETTES.noise = [
    P('cart', '#f5efd9', '#1b1f4b', '#e23d4b', '#f2b632'), P('dmg', '#dfe8b8', '#17301c', '#2f6b2f', '#8aa53a'),
    P('sky', '#cfeaff', '#132a52', '#ff5b3a', '#ffd23f'), P('neon', '#12142e', '#eef0ff', '#ff3f8e', '#3fe0ff'),
    P('amber', '#1a1206', '#ffcf7a', '#ff9d1e', '#ff5a36'), P('grape', '#2a1a4a', '#f3e9ff', '#b6ff3b', '#ff6ad5'),
  ];
  PALETTES.aether = [
    P('dawn', '#fdfcf8', '#1d2547', '#c2a04e', '#9fc4e8'), P('azure', '#f8fbff', '#173a5e', '#4f8fd6', '#f0c36a'),
    P('amethyst', '#fbf9ff', '#2e1f4d', '#9a6fc0', '#e7b7c8'), P('rose', '#fff9f7', '#4a1f2e', '#d0546a', '#e6b85c'),
    P('jade', '#f7fcfa', '#0f3d3a', '#2fa38a', '#d9b96a'), P('vesper', '#0f1530', '#eef0fa', '#d9b96a', '#7fa8e0'),
  ];
  PALETTES.glass.push(
    { id: 'neonrain', accent: '#ff5fd2', c: ['#2b6cff', '#ff4fc3', '#ffb347', '#28d7c4'], dark: true },
    { id: 'midnight', accent: '#6ea8ff', c: ['#1d3b8f', '#3a6bd6', '#6b4bd1', '#1fa2b8'], dark: true },
    { id: 'hearth', accent: '#ff8a3d', c: ['#ff7a2f', '#c9354a', '#ffc15a', '#7a3bd1'], dark: true });
  PALETTES.hype.push(
    { id: 'vapor', c: ['#ff9ad5', '#6ff7f0', '#8a5cff', '#ffd36b'] },
    { id: 'kiwi', c: ['#b9f24b', '#1fc8a9', '#ff5f5f', '#ffd84a'] },
    { id: 'tokyo', c: ['#ff3d7f', '#3df0ff', '#ffe93d', '#7a3dff'] });
  PALETTES.swiss.push(
    { id: 'klein', accent: '#002fa7', paper: '#f4f1e8', ink: '#101218' },
    { id: 'bauhaus', accent: '#e63b2e', paper: '#f3ead2', ink: '#1b2a6b', art: ['#f2b705', '#1b2a6b'] },
    { id: 'magenta', accent: '#e6007e', paper: '#f4f2ee', ink: '#141414' });
  PALETTES.kanso.push(P('kintsugi', '#f4f1ea', '#1c1a17', '#b8892b', '#3d5a52'), P('ai', '#eef0f3', '#16233a', '#274a78', '#c9a04a'), P('kaki', '#f6ede0', '#2b1d14', '#c4622d', '#5a6e3a'));
  PALETTES.noise.push(P('lava', '#1c0f10', '#ffe9d6', '#ff5a1f', '#ffc23d'), P('ice', '#eaf6ff', '#102a43', '#19a7ce', '#ff6b9d'), P('hall', '#140a2e', '#f4ecff', '#ffe14d', '#3df0ff'));
  PALETTES.aether.push(P('stained', '#fbfaf6', '#1f1a3d', '#b3263a', '#2f6fb5'), P('incense', '#faf5ea', '#3a2a1a', '#b07a2a', '#8a9a6a'), P('nocturne', '#0c1024', '#e8ecfb', '#8fb4ff', '#e6c36a'));
  for (const id of ART) CUSTOM_FIELDS[id] = [['paper', 'cf_art_paper', 'cf_art_paper_desc'], ['ink', 'cf_art_ink', 'cf_art_ink_desc'], ['a', 'cf_art_a', 'cf_art_a_desc'], ['b', 'cf_art_b', 'cf_art_b_desc']];
  const artVars = (skin, p, dark) => {
    let { paper, ink, a, b } = p;
    if (dark && luminance(paper) > luminance(ink)) [paper, ink] = [ink, paper];
    const m = (t) => mix(paper, ink, t);
    return {
      '--background-primary': paper, '--background-primary-alt': m(.04), '--background-secondary': m(.07), '--background-secondary-alt': m(.13),
      '--background-modifier-border': skin === 'noise' ? ink : m(.18), '--background-modifier-border-hover': m(.45), '--background-modifier-border-focus': a,
      '--background-modifier-hover': m(.09), '--background-modifier-active-hover': mix(paper, a, .2), '--interactive-normal': paper, '--interactive-hover': mix(paper, a, .18),
      '--interactive-accent': a, '--interactive-accent-hover': mix(a, ink, .25), '--text-on-accent': onColor(a, '#111111', '#ffffff'),
      '--text-normal': ink, '--text-muted': mix(ink, paper, .35), '--text-faint': mix(ink, paper, .58), '--text-accent': mix(a, ink, .15), '--text-accent-hover': mix(a, ink, .4),
      '--text-highlight-bg': mix(paper, b, .5), '--text-selection': mix(paper, a, .28), '--ribbon-background': ink,
      '--tab-container-background': skin === 'noise' ? ink : m(.07), '--tab-background-active': paper,
      '--art-a': a, '--art-b': b, '--art-deep': ink, '--art-paper': paper, '--art-on-a': onColor(a, '#111111', '#ffffff'), '--art-ink': a,
      '--kanso-stroke': m(.5), '--kanso-wash': mix(paper, a, .08), '--px-ink': ink, '--px-gold': b, '--noise-pink': a, '--noise-lime': b, '--noise-blue': mix(a, b, .5),
      '--aether-gold': a, '--aether-line': mix(paper, a, .6), '--aether-halo': mix(paper, b, .4), '--ae-deep': ink,
    };
  };
  const ART_VARS = Object.keys(artVars('kanso', PALETTES.kanso[0], false));

  NOTE_FX.kanso.push('unroll', 'fold', 'bleed');
  NOTE_FX.noise.push('blink', 'door', 'drop', 'zoom');
  NOTE_FX.aether.push('prism', 'curtain', 'bloom', 'drift');
  const soft = 'cubic-bezier(.22, 1, .36, 1)', st = (n) => 'steps(' + n + ', end)';
  Object.assign(NOTE_VT, {
    unroll: () => [['old', { opacity: [1, 0] }, { duration: 500 }], ['new', { clipPath: ['inset(0 0 100% 0)', 'inset(0 0 0 0)'] }, { duration: 900, easing: soft }]],
    fold: () => [
      ['old', { transformOrigin: ['50% 0', '50% 0'], transform: ['perspective(1400px) rotateX(0deg)', 'perspective(1400px) rotateX(-80deg)'], opacity: [1, 0] }, { duration: 620, easing: 'ease-in' }],
      ['new', { transformOrigin: ['50% 100%', '50% 100%'], transform: ['perspective(1400px) rotateX(60deg)', 'perspective(1400px) rotateX(0deg)'], opacity: [0, 1] }, { duration: 820, delay: 200, easing: soft }],
    ],
    bleed: () => [['old', { opacity: [1, 0], filter: ['grayscale(0) blur(0px)', 'grayscale(1) blur(6px)'] }, { duration: 600 }], ['new', { opacity: [0, 1], filter: ['grayscale(1) blur(8px) contrast(1.6)', 'grayscale(0) blur(0px) contrast(1)'] }, { duration: 1100, easing: soft }]],
    blink: () => [['old', { opacity: [1, 0, 1, 0] }, { duration: 320, easing: st(4) }], ['new', { opacity: [0, 1, 0, 1], filter: ['invert(1)', 'invert(1)', 'invert(0)', 'invert(0)'] }, { duration: 420, delay: 200, easing: st(4) }]],
    door: () => [['old', { clipPath: ['inset(0 0 0 0)', 'inset(50% 0 50% 0)'] }, { duration: 340, easing: st(7) }], ['new', { clipPath: ['inset(50% 0 50% 0)', 'inset(0 0 0 0)'] }, { duration: 380, delay: 340, easing: st(8) }]],
    drop: () => [['old', { transform: ['translateY(0)', 'translateY(100%)'] }, { duration: 460, easing: st(8) }], ['new', { transform: ['translateY(-100%)', 'translateY(0)', 'translateY(-4%)', 'translateY(0)'], offset: [0, .7, .85, 1] }, { duration: 620, easing: st(10) }]],
    zoom: () => [['old', { transform: ['scale(1)', 'scale(3)'], opacity: [1, 0] }, { duration: 360, easing: st(5) }], ['new', { transform: ['scale(.25)', 'scale(1)'], opacity: [0, 1] }, { duration: 420, delay: 200, easing: st(6) }]],
    prism: () => [['old', { opacity: [1, 0], filter: ['hue-rotate(0deg) blur(0px)', 'hue-rotate(80deg) blur(4px)'] }, { duration: 560 }], ['new', { opacity: [0, 1], filter: ['hue-rotate(-80deg) blur(5px) brightness(1.4)', 'hue-rotate(0deg) blur(0px) brightness(1)'] }, { duration: 1000, easing: soft }]],
    curtain: () => [['old', { clipPath: ['inset(0 0 0 0)', 'inset(0 0 100% 0)'], filter: ['brightness(1)', 'brightness(1.6)'] }, { duration: 700, easing: soft }], ['new', { transform: ['translateY(30px)', 'translateY(0)'], opacity: [0, 1] }, { duration: 900, delay: 150, easing: soft }]],
    bloom: () => [['old', { opacity: [1, 0] }, { duration: 420 }], ['new', { transform: ['scale(1.06)', 'scale(1)'], opacity: [0, 1], filter: ['brightness(2.2) blur(5px)', 'brightness(1) blur(0px)'] }, { duration: 1100, easing: soft }]],
    drift: () => [['old', { transform: ['translate(0,0)', 'translate(-40px,-24px)'], opacity: [1, 0] }, { duration: 600, easing: 'ease-in' }], ['new', { transform: ['translate(40px,24px)', 'translate(0,0)'], opacity: [0, 1] }, { duration: 950, delay: 120, easing: soft }]],
  });
  CHECK_FX.kanso = ['enso', 'drops', 'brush', 'seal', 'rings'];
  CHECK_FX.noise = ['coin', 'life', 'combo', 'pixels', 'clear'];
  CHECK_FX.aether = ['rays', 'halo', 'motes', 'beam', 'star'];
  const T = 'translate(-50%,-50%) ', A = 'var(--art-a)', B = 'var(--art-b)', INK = 'var(--art-deep)';
  const rnd = (a, b) => a + Math.random() * (b - a);
  const fx = (x, y, css, frames, opt, text) => {
    const e = document.createElement('div');
    e.className = 'skin-check-fx';
    if (text) e.textContent = text;
    Object.assign(e.style, { position: 'fixed', left: x + 'px', top: y + 'px', pointerEvents: 'none', zIndex: 9999 }, css);
    document.body.appendChild(e);
    const an = e.animate(frames, Object.assign({ fill: 'both', duration: 900, easing: soft }, opt));
    an.onfinish = an.oncancel = () => e.remove();
  };
  const pop = (x, y, text, color, size, dy) => fx(x, y, { font: '900 ' + size + 'px/1 "Cascadia Mono",Consolas,monospace', color, textShadow: '2px 2px 0 ' + INK, whiteSpace: 'nowrap' },
    { transform: [T + 'translateY(0)', T + 'translateY(' + (dy || -64) + 'px)'], opacity: [1, 1, 0] }, { duration: 850, easing: st(7) }, text);

  module.exports = class extends Base {
    paletteOf(skin) {
      if (!ART.includes(skin)) return super.paletteOf(skin);
      const id = this.settings.palette[skin];
      if (id === 'custom' && this.settings.custom[skin]) return Object.assign({ id: 'custom' }, this.settings.custom[skin]);
      return PALETTES[skin].find((p) => p.id === id) || PALETTES[skin][0];
    }
    customFields(skin) {
      if (!ART.includes(skin)) return super.customFields(skin);
      const p = this.paletteOf(skin);
      return { paper: p.paper, ink: p.ink, a: p.a, b: p.b };
    }
    applyPalette() {
      super.applyPalette();
      const skin = this.settings.skin;
      const vars = ART.includes(skin) ? artVars(skin, this.paletteOf(skin), this.isDark()) : {};
      for (const body of this.bodies()) for (const n of ART_VARS) { if (n in vars) body.style.setProperty(n, vars[n]); else body.style.removeProperty(n); }
    }
    async setPalette(id) {
      await super.setPalette(id);
      const skin = this.settings.skin, p = (PALETTES[skin] || []).find((q) => q.id === id);
      if (skin !== 'glass' || typeof this.app.changeTheme !== 'function') return;
      if (p && p.dark && !this.isDark()) { this.settings.forcedDark = true; this.app.changeTheme('obsidian'); await this.saveData(this.settings); }
      else if (!(p && p.dark) && this.settings.forcedDark) { this.restoreForcedDark(); await this.saveData(this.settings); }
    }
    async setCustom(skin, fields) {
      if (skin === 'glass' && this.settings.forcedDark) this.restoreForcedDark();
      await super.setCustom(skin, fields);
    }
    nextPalette() {
      const skin = this.settings.skin;
      if (!ART.includes(skin)) return super.nextPalette();
      const ids = PALETTES[skin].map((p) => p.id);
      const next = ids[(ids.indexOf(this.settings.palette[skin]) + 1) % ids.length];
      this.setPalette(next);
      new Notice(t('noticePalette', { name: palName(skin, next) }));
    }
    openCustom() {
      const skin = this.settings.skin;
      if (!ART.includes(skin)) return super.openCustom();
      new PaletteModal(this.app, this, skin).open();
    }
    openMenu(evt) {
      const skin = this.settings.skin;
      if (!ART.includes(skin)) return super.openMenu(evt);
      const menu = new Menu();
      for (const id of SKIN_IDS) menu.addItem((i) => i.setTitle(skinLabel(id)).setIcon(SKINS[id].icon || 'palette').setChecked(skin === id).onClick((e) => this.setSkin(id, e)));
      menu.addSeparator();
      menu.addItem((i) => i.setTitle(t('menuDisable')).setIcon('undo-2').onClick((e) => this.setSkin('none', e)));
      menu.addSeparator();
      const cur = this.settings.palette[skin] || PALETTES[skin][0].id;
      for (const p of PALETTES[skin]) menu.addItem((i) => i.setTitle(t('menuPalettePrefix', { name: palName(skin, p.id) })).setIcon('palette').setChecked(cur === p.id).onClick(() => this.setPalette(p.id)));
      menu.addItem((i) => i.setTitle(t('menuCustomColors')).setIcon('pipette').setChecked(cur === 'custom').onClick(() => this.openCustom()));
      menu.addSeparator();
      menu.addItem((i) => i.setTitle(t('menuNoteFx')).setIcon('sparkles').setChecked(!!this.settings.noteFx).onClick(() => this.toggleNoteFx()));
      if (this.cycleArtMotion) menu.addItem((i) => i.setTitle(t('menuArtMotionShort')).setIcon('activity').onClick(() => this.cycleArtMotion()));
      if (this.toggleArtPanel) menu.addItem((i) => i.setTitle(t('menuArtPanel')).setIcon('orbit').setChecked(this.settings.artPanel !== false).onClick(() => this.toggleArtPanel()));
      if (evt && typeof evt.clientX === 'number') menu.showAtMouseEvent(evt);
      else menu.showAtPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
    }
    checkFx(skin, x, y, row) {
      if (!ART.includes(skin)) return super.checkFx(skin, x, y, row);
      if (reducedMotion()) return;
      const s = pickOther(CHECK_FX[skin], this.lastCheck[skin]);
      this.lastCheck[skin] = s;
      const rl = row ? row.left : x, rw = row ? Math.min(row.width, 560) : 300, ry = row ? row.top + row.height / 2 : y;
      if (s === 'enso') fx(x, y, { width: '76px', height: '76px', borderRadius: '50%', border: '6px solid ' + INK, borderRightColor: 'transparent' }, { transform: [T + 'rotate(-140deg) scale(.3)', T + 'rotate(30deg) scale(1)', T + 'rotate(50deg) scale(1.06)'], opacity: [0, .9, 0] }, { duration: 1200 });
      if (s === 'drops') for (let i = 0; i < 5; i++) { const d = rnd(8, 24), tr = `translate(${rnd(-40, 60)}px,${rnd(-26, 26)}px) `; fx(x, y, { width: d + 'px', height: d + 'px', borderRadius: '50%', background: i % 3 ? INK : A, filter: 'blur(1px)' }, { transform: [T + tr + 'scale(0)', T + tr + 'scale(1)', T + tr + 'scale(2.6)'], opacity: [.85, .5, 0] }, { duration: 1100, delay: i * 80 }); }
      if (s === 'brush') fx(rl, ry, { width: rw + 'px', height: '10px', background: INK, borderRadius: '60% 40% 50% 30%', transformOrigin: '0 50%' }, { transform: ['scaleX(0) skewX(-20deg)', 'scaleX(1) skewX(-20deg)', 'scaleX(1) skewX(-20deg)'], opacity: [.75, .55, 0] }, { duration: 1000 });
      if (s === 'seal') fx(x + 40, y, { width: '46px', height: '46px', background: A, color: '#fff', font: '600 28px/46px "Songti SC",SimSun,serif', textAlign: 'center', borderRadius: '5px' }, { transform: [T + 'scale(2.6) rotate(-20deg)', T + 'scale(1) rotate(-7deg)', T + 'scale(1) rotate(-7deg)'], opacity: [0, 1, 0], offset: [0, .22, 1] }, { duration: 1300 }, '済');
      if (s === 'rings') for (let i = 0; i < 4; i++) fx(x, y, { width: '30px', height: '30px', borderRadius: '50%', border: '1px solid ' + INK }, { transform: [T + 'scale(.2)', T + 'scale(' + (3 + i * 1.6) + ')'], opacity: [.8, 0] }, { duration: 1500, delay: i * 140 });
      if (s === 'coin') { fx(x, y, { width: '18px', height: '22px', background: B, border: '3px solid ' + INK }, { transform: [T + 'translateY(0) scaleX(1)', T + 'translateY(-70px) scaleX(.15)', T + 'translateY(-92px) scaleX(1)', T + 'translateY(-50px) scaleX(.15)'], opacity: [1, 1, 1, 0] }, { duration: 620, easing: st(9) }); pop(x + 34, y, '+100', B, 16); }
      if (s === 'life') pop(x + 20, y, '+1 ♥', A, 22, -80);
      if (s === 'combo') { const now = Date.now(); this.artCombo = now - (this.artComboT || 0) < 5000 ? (this.artCombo || 1) + 1 : 1; this.artComboT = now; pop(x + 60, y, this.artCombo > 1 ? 'COMBO ×' + this.artCombo : 'NICE!', this.artCombo % 2 ? B : A, Math.min(44, 20 + this.artCombo * 4), -50); }
      if (s === 'pixels') for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, r = rnd(40, 90); fx(x, y, { width: '8px', height: '8px', background: [A, B, INK][i % 3] }, { transform: [T + 'translate(0,0)', T + `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px)`], opacity: [1, 1, 0] }, { duration: 560, easing: st(6) }); }
      if (s === 'clear') fx(rl, ry, { background: INK, color: B, padding: '4px 14px', font: '900 15px/1.2 "Cascadia Mono",Consolas,monospace', letterSpacing: '.2em', whiteSpace: 'nowrap', transform: 'translateY(-50%)', boxShadow: '4px 4px 0 ' + A }, { clipPath: ['inset(0 100% 0 0)', 'inset(0 0 0 0)', 'inset(0 0 0 0)', 'inset(0 0 0 100%)'], offset: [0, .25, .75, 1] }, { duration: 1300, easing: st(16) }, '★ QUEST CLEAR ★');
      if (s === 'rays') for (let i = 0; i < 14; i++) { const r = 'rotate(' + i * (360 / 14) + 'deg) '; fx(x, y, { width: '1px', height: '52px', background: A, transformOrigin: '50% 0' }, { transform: [r + 'translateY(8px) scaleY(0)', r + 'translateY(16px) scaleY(1)', r + 'translateY(70px) scaleY(0)'], opacity: [0, 1, 0] }, { duration: 1000 }); }
      if (s === 'halo') for (let i = 0; i < 3; i++) fx(x, y, { width: '40px', height: '40px', borderRadius: '50%', border: '1px solid ' + A, boxShadow: '0 0 18px ' + B }, { transform: [T + 'scale(.2)', T + 'scale(' + (2.4 + i * 1.2) + ')'], opacity: [1, 0] }, { duration: 1300, delay: i * 160 });
      if (s === 'motes') for (let i = 0; i < 10; i++) { const d = rnd(3, 7); fx(x + rnd(-10, rw * .5), y, { width: d + 'px', height: d + 'px', borderRadius: '50%', background: i % 2 ? A : B, boxShadow: '0 0 8px ' + A }, { transform: ['translate(0,0)', `translate(${rnd(-20, 20)}px,${rnd(-150, -70)}px)`], opacity: [0, 1, 0] }, { duration: rnd(1000, 1700), delay: i * 50 }); }
      if (s === 'beam') fx(x, 0, { top: '0px', width: '2px', height: '100vh', background: 'linear-gradient(transparent,' + A + ' 30%,' + A + ' 70%,transparent)' }, { transform: ['translateX(-50%) scaleY(0)', 'translateX(-50%) scaleY(1)', 'translateX(-50%) scaleX(18)'], opacity: [0, .9, 0] }, { duration: 1000 });
      if (s === 'star') fx(x, y, { font: '400 34px/1 serif', color: A, textShadow: '0 0 14px ' + B }, { transform: [T + 'scale(0) rotate(0deg)', T + 'scale(1.5) rotate(90deg)', T + 'scale(.6) rotate(180deg) translateY(-30px)'], opacity: [0, 1, 0] }, { duration: 1100 }, '✦');
    }
    onunload() {
      for (const body of this.bodies()) for (const n of ART_VARS) body.style.removeProperty(n);
      super.onunload();
    }
  };
})();
