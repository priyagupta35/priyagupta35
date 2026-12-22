import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_PATH = path.join(__dirname, 'data', 'github.json');
const CARDS_DIR = path.join(__dirname, 'cards');
const FONT_DIR = path.join(ROOT, 'node_modules', '@fontsource', 'jetbrains-mono', 'files');

const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));

// Load GitHub data or fall back to clearly labelled sample data
async function loadData() {
  try {
    const raw = await fs.readFile(DATA_PATH, 'utf8');
    return JSON.parse(raw);
  } catch {
    return buildSampleData();
  }
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildSampleData() {
  const rand = seededRand(20261222);
  const weeks = [];
  const today = new Date('2026-12-22T00:00:00Z');
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - (52 * 7 - 1));
  // Align to Sunday
  start.setUTCDate(start.getUTCDate() - start.getUTCDay());

  let total = 0;
  let longestStreak = { length: 0, start: null, end: null };
  let curLen = 0;
  let curStart = null;
  const allDays = [];

  for (let w = 0; w < 53; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(start);
      date.setUTCDate(start.getUTCDate() + w * 7 + d);
      if (date > today) continue;
      const iso = date.toISOString().slice(0, 10);
      const isForcedStreak = w >= 24 && w <= 26 && (w < 26 || d <= 2);
      const r = rand();
      let count = 0;
      if (isForcedStreak) {
        count = 2 + Math.floor(rand() * 7);
      } else if (r > 0.42) {
        count = 1 + Math.floor(Math.pow(rand(), 1.8) * 10);
      }
      const level = count === 0 ? 'NONE'
        : count <= 2 ? 'FIRST_QUARTILE'
        : count <= 5 ? 'SECOND_QUARTILE'
        : count <= 8 ? 'THIRD_QUARTILE'
        : 'FOURTH_QUARTILE';
      days.push({ date: iso, contributionCount: count, contributionLevel: level });
      allDays.push({ date: iso, contributionCount: count });
      total += count;
      if (count > 0) {
        if (curLen === 0) curStart = iso;
        curLen++;
        if (curLen > longestStreak.length) {
          longestStreak = { length: curLen, start: curStart, end: iso };
        }
      } else {
        curLen = 0;
        curStart = null;
      }
    }
    if (days.length > 0) weeks.push({ contributionDays: days });
  }

  let streakLen = 0;
  let sStart = null;
  let sEnd = null;
  for (let i = allDays.length - 1; i >= 0; i--) {
    if (allDays[i].contributionCount > 0) {
      if (!sEnd) sEnd = allDays[i].date;
      sStart = allDays[i].date;
      streakLen++;
    } else if (i === allDays.length - 1) {
      continue;
    } else {
      break;
    }
  }

  return {
    isSample: true,
    username: config.username,
    stats: {
      commits: 342,
      prs: 18,
      issues: 12,
      stars: 10,
      repos: 12,
      followers: 1
    },
    languages: [
      { name: 'Java', color: '#B07219', percent: 48 },
      { name: 'Python', color: '#3572A5', percent: 31 },
      { name: 'HTML', color: '#E34C26', percent: 11 },
      { name: 'Dockerfile', color: '#384D54', percent: 6 },
      { name: 'Other', color: '#8C7A76', percent: 4 }
    ],
    contributions: {
      total,
      currentStreak: { length: streakLen, start: sStart, end: sEnd },
      longestStreak,
      weeks
    }
  };
}

const data = await loadData();

// Load base font buffers once
const regularFontBuf = await fs.readFile(path.join(FONT_DIR, 'jetbrains-mono-latin-400-normal.woff2'));
const boldFontBuf = await fs.readFile(path.join(FONT_DIR, 'jetbrains-mono-latin-700-normal.woff2'));

async function buildFontFaceCss(text, { includeBold = true } = {}) {
  const uniqueChars = [...new Set((text + ' 0123456789.-:>/()[]·→').split(''))].join('');
  const regSub = await subsetFont(regularFontBuf, uniqueChars, { targetFormat: 'woff2' });
  let css = `@font-face{font-family:'JBMono';font-weight:400;font-style:normal;src:url('data:font/woff2;base64,${regSub.toString('base64')}') format('woff2');}`;
  if (includeBold) {
    const boldSub = await subsetFont(boldFontBuf, uniqueChars, { targetFormat: 'woff2' });
    css += `@font-face{font-family:'JBMono';font-weight:700;font-style:normal;src:url('data:font/woff2;base64,${boldSub.toString('base64')}') format('woff2');}`;
  }
  return css;
}

function esc(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function shortHash(text) {
  return crypto.createHash('sha1').update(text).digest('hex').slice(0, 7);
}

function formatDateShort(iso) {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00Z');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

function wrapText(text, maxChars) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length <= maxChars) {
      line = (line + ' ' + w).trim();
    } else {
      if (line) lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// 5x7 pixel font
const PIXEL_FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  ' ': ['000', '000', '000', '000', '000', '000', '000']
};

// Icon lookup via simple-icons + clean fallback line icons
const FALLBACK_ICONS = {
  globe: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
  linkedin: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.124 2.062 2.062 0 0 1 0 4.124zM7.119 20.452H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>`,
  java: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><line x1="6" y1="2" x2="6" y2="4"/><line x1="10" y1="2" x2="10" y2="4"/><line x1="14" y1="2" x2="14" y2="4"/></svg>`,
  default: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9h6v6H9z"/></svg>`
};

function getIconSvg(slug, color, size, x, y) {
  const key = 'si' + slug.charAt(0).toUpperCase() + slug.slice(1);
  const icon = simpleIcons[key];
  if (icon) {
    return `<g transform="translate(${x}, ${y}) scale(${size / 24})"><path d="${icon.path}" fill="${color}"/></g>`;
  }
  const fb = FALLBACK_ICONS[slug] || (slug === 'openjdk' ? FALLBACK_ICONS.java : FALLBACK_ICONS.default);
  const svgTag = fb.match(/<svg([^>]*)>/)?.[1] || '';
  const attrs = svgTag.replace(/viewBox="[^"]*"/, '').replaceAll('currentColor', color).trim();
  const inner = fb.replace(/<svg[^>]*>/, '').replace('</svg>', '').replaceAll('currentColor', color);
  return `<g transform="translate(${x}, ${y}) scale(${size / 24})" ${attrs}>${inner}</g>`;
}

// Extract 40x40 grayscale grid from avatar.jpg
async function readAvatarGrid() {
  const avatarPath = path.join(ROOT, config.avatar);
  const meta = await sharp(avatarPath).metadata();
  const crop = config.avatarCrop || { left: 0.25, top: 0.2, width: 0.5, height: 0.5 };
  const left = Math.max(0, Math.round((meta.width || 400) * crop.left));
  const top = Math.max(0, Math.round((meta.height || 400) * crop.top));
  const width = Math.min((meta.width || 400) - left, Math.round((meta.width || 400) * crop.width));
  const height = Math.min((meta.height || 400) - top, Math.round((meta.height || 400) * crop.height));

  const size = 40;
  const buf = await sharp(avatarPath)
    .extract({ left, top, width, height })
    .resize(size, size, { fit: 'cover' })
    .grayscale()
    .normalize()
    .raw()
    .toBuffer();

  // Compute min/max for contrast stretching
  let min = 255, max = 0;
  for (let i = 0; i < buf.length; i++) {
    if (buf[i] < min) min = buf[i];
    if (buf[i] > max) max = buf[i];
  }
  const span = Math.max(1, max - min);

  const grid = [];
  for (let r = 0; r < size; r++) {
    const row = [];
    for (let c = 0; c < size; c++) {
      const val = buf[r * size + c];
      const norm = (val - min) / span; // 0 = darkest, 1 = brightest
      row.push(norm);
    }
    grid.push(row);
  }
  return grid;
}

const avatarGrid = config.avatar ? await readAvatarGrid() : null;

function svgShell({ width, height, title, css, body, p, fontCss }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <style>
    ${fontCss}
    text { font-family: 'JBMono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    ${css}
    @media (prefers-reduced-motion: reduce) {
      * { animation: none !important; opacity: 1 !important; transform: none !important; }
      .sweep { opacity: 0 !important; }
    }
  </style>
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="16" fill="${p.card}" stroke="${p.border}" stroke-width="1.5"/>
  ${body}
</svg>
`;
}

function sampleBadge(x, y, p) {
  if (!data.isSample) return '';
  return `<g transform="translate(${x}, ${y})">
    <rect x="0" y="0" width="96" height="22" rx="6" fill="${p.squares[0]}" stroke="${p.border}" stroke-width="1"/>
    <text x="48" y="14.5" text-anchor="middle" font-size="10" font-weight="400" fill="${p.muted}">Sample data</text>
  </g>`;
}

// 1. HEADER CARD (1280 x 360 clean centered, or 1280 x 420 with avatar)
async function renderHeader(mode) {
  const p = config.palette[mode];
  const hasAvatar = Boolean(avatarGrid);
  const W = 1280;
  const H = hasAvatar ? 420 : 368;
  const textContent = `${config.headerName} ${config.fullName} ${config.role} ${config.location} ~/${config.username} @${config.username} B.Tech CSBS '27`;
  const fontCss = await buildFontFaceCss(textContent);

  const name = config.headerName.toUpperCase().slice(0, 8);
  const nameCols = name.length * 6 - 1;
  const gridCols = hasAvatar ? Math.max(nameCols + 4, 33) : Math.max(nameCols + 10, 41);
  const gridRows = 9;
  const colOff = Math.floor((gridCols - nameCols) / 2);
  const rowOff = 1;

  const isLetter = new Set();
  for (let i = 0; i < name.length; i++) {
    const ch = PIXEL_FONT[name[i]] || PIXEL_FONT[' '];
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < ch[r].length; c++) {
        if (ch[r][c] === '1') {
          isLetter.add(`${colOff + i * 6 + c},${rowOff + r}`);
        }
      }
    }
  }

  const rand = seededRand(42);
  const cell = hasAvatar ? 17.5 : 18.2;
  const gap = 4.4;
  const step = cell + gap;
  const gridW = gridCols * step - gap;
  const gx0 = hasAvatar ? 446 + Math.round((780 - gridW) / 2) : Math.round((W - gridW) / 2);
  const gy0 = hasAvatar ? 78 : 66;

  let nameRects = '';
  for (let c = 0; c < gridCols; c++) {
    for (let r = 0; r < gridRows; r++) {
      const key = `${c},${r}`;
      const lit = isLetter.has(key);
      const x = (gx0 + c * step).toFixed(1);
      const y = (gy0 + r * step).toFixed(1);
      const baseLvl = Math.floor(rand() * 2);
      const baseFill = p.squares[baseLvl];
      const litFill = mode === 'dark' ? p.squares[4] : p.squares[3];
      const delay = (0.25 + (c / gridCols) * 1.15 + r * 0.025).toFixed(3);
      if (lit) {
        nameRects += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3.8" fill="${baseFill}"/>`;
        nameRects += `<rect class="px-on" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3.8" fill="${litFill}" style="animation-delay:${delay}s"/>`;
      } else {
        nameRects += `<rect class="px-bg" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3.8" fill="${baseFill}" style="animation-delay:${(rand() * 0.35).toFixed(3)}s"/>`;
      }
    }
  }

  let avatarBlock = '';
  if (hasAvatar) {
    const avSize = 40;
    const avCell = 6.2;
    const avGap = 2.0;
    const avStep = avCell + avGap;
    const avX0 = 56;
    const avY0 = Math.round((H - (avSize * avStep - avGap)) / 2);
    let avatarRects = '';
    for (let r = 0; r < avSize; r++) {
      for (let c = 0; c < avSize; c++) {
        const norm = avatarGrid[r][c];
        const dx = (c - 19.5) / 20.5;
        const dy = (r - 19.5) / 20.5;
        if (Math.sqrt(dx * dx + dy * dy) > 1.28) continue;
        const shadeIdx = mode === 'light'
          ? Math.min(6, Math.max(0, Math.round((1 - norm) * 6)))
          : Math.min(6, Math.max(0, Math.round(norm * 6)));
        const fill = p.avatarShades[shadeIdx];
        const delay = ((r + c) / 80 * 1.4).toFixed(3);
        const x = (avX0 + c * avStep).toFixed(1);
        const y = (avY0 + r * avStep).toFixed(1);
        avatarRects += `<rect class="av" x="${x}" y="${y}" width="${avCell}" height="${avCell}" rx="1.6" fill="${fill}" style="animation-delay:${delay}s"/>`;
      }
    }
    avatarBlock = `
      <rect x="${avX0 - 10}" y="${avY0 - 10}" width="${avSize * avStep - avGap + 20}" height="${avSize * avStep - avGap + 20}" rx="12" fill="none" stroke="${p.border}" stroke-width="1"/>
      <g>${avatarRects}</g>`;
  }

  const css = `
    .av {
      animation: avPop 12s cubic-bezier(.22,1,.36,1) infinite;
      transform-box: fill-box;
      transform-origin: center;
    }
    @keyframes avPop {
      0%, 2% { opacity: 0.08; transform: scale(0.4); }
      14%, 86% { opacity: 1; transform: scale(1); }
      96%, 100% { opacity: 0.08; transform: scale(0.4); }
    }
    .px-on {
      animation: pxBuild 12s ease-in-out infinite;
    }
    @keyframes pxBuild {
      0%, 6% { opacity: 0; }
      18%, 85% { opacity: 1; }
      96%, 100% { opacity: 0; }
    }
    .px-bg {
      animation: pxDim 12s ease-in-out infinite;
    }
    @keyframes pxDim {
      0%, 4% { opacity: 0.95; }
      18%, 85% { opacity: 0.52; }
      96%, 100% { opacity: 0.95; }
    }
    .sweep {
      opacity: 0;
      animation: sweepMove 12s ease-in-out infinite;
    }
    @keyframes sweepMove {
      0%, 24% { transform: translateX(-260px); opacity: 0; }
      28% { opacity: 0.24; }
      46% { transform: translateX(${gridW + 220}px); opacity: 0; }
      100% { transform: translateX(${gridW + 220}px); opacity: 0; }
    }
    .meta {
      animation: metaFade 12s ease-out infinite;
    }
    @keyframes metaFade {
      0%, 10% { opacity: 0; transform: translateY(6px); }
      22%, 86% { opacity: 1; transform: translateY(0); }
      96%, 100% { opacity: 0; transform: translateY(6px); }
    }
  `;

  const topChrome = hasAvatar ? '' : `
    <text x="48" y="38" font-size="13" font-weight="400" fill="${p.muted}">~/${esc(config.username)}</text>
    <circle cx="${W - 156}" cy="33.5" r="4" fill="${p.squares[mode === 'dark' ? 4 : 3]}"/>
    <text x="${W - 144}" y="38" font-size="12.5" font-weight="400" fill="${p.muted}">@${esc(config.username)}</text>
    <line x1="48" y1="50" x2="${W - 48}" y2="50" stroke="${p.border}" stroke-width="1"/>
  `;

  const metaBlock = hasAvatar ? `
    <g class="meta">
      <line x1="${gx0}" y1="296" x2="${gx0 + gridW}" y2="296" stroke="${p.border}" stroke-width="1.2"/>
      <text x="${gx0}" y="330" font-size="18" font-weight="700" fill="${p.text}">${esc(config.role)}</text>
      <text x="${gx0}" y="362" font-size="14" font-weight="400" fill="${p.muted}">${esc(config.location)}  ·  @${esc(config.username)}</text>
      <rect x="${gx0 + gridW - 76}" y="346" width="12" height="12" rx="2.5" fill="${p.squares[0]}"/>
      <rect x="${gx0 + gridW - 60}" y="346" width="12" height="12" rx="2.5" fill="${p.squares[1]}"/>
      <rect x="${gx0 + gridW - 44}" y="346" width="12" height="12" rx="2.5" fill="${p.squares[2]}"/>
      <rect x="${gx0 + gridW - 28}" y="346" width="12" height="12" rx="2.5" fill="${p.squares[3]}"/>
      <rect x="${gx0 + gridW - 12}" y="346" width="12" height="12" rx="2.5" fill="${p.squares[4]}"/>
    </g>
  ` : `
    <g class="meta">
      <line x1="${W / 2 - 360}" y1="286" x2="${W / 2 + 360}" y2="286" stroke="${p.border}" stroke-width="1"/>
      <text x="${W / 2}" y="318" text-anchor="middle" font-size="18" font-weight="700" fill="${p.text}">${esc(config.role)}</text>
      <text x="${W / 2}" y="344" text-anchor="middle" font-size="13.5" font-weight="400" fill="${p.muted}">${esc(config.location)}  ·  B.Tech CSBS '27  ·  @${esc(config.username)}</text>
    </g>
  `;

  const body = `
    <defs>
      <clipPath id="gridClip">
        <rect x="${gx0 - 4}" y="${gy0 - 4}" width="${gridW + 8}" height="${gridRows * step + 4}" rx="8"/>
      </clipPath>
      <linearGradient id="sheen" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="${p.card}" stop-opacity="0"/>
        <stop offset="50%" stop-color="#FFFFFF" stop-opacity="${mode === 'dark' ? '0.6' : '0.85'}"/>
        <stop offset="100%" stop-color="${p.card}" stop-opacity="0"/>
      </linearGradient>
    </defs>

    ${topChrome}
    ${avatarBlock}

    <!-- Pixel name grid -->
    <g>${nameRects}</g>
    <g clip-path="url(#gridClip)">
      <rect class="sweep" x="${gx0}" y="${gy0 - 10}" width="180" height="${gridRows * step + 20}" fill="url(#sheen)"/>
    </g>

    ${metaBlock}
  `;

  return svgShell({ width: W, height: H, title: `${config.fullName} — GitHub Profile`, css, body, p, fontCss });
}

// 2. ABOUT CARD (git log --graph)
async function renderAbout(mode) {
  const p = config.palette[mode];
  const W = 1280;
  const rows = config.about;
  const rowH = 54;
  const H = 104 + rows.length * rowH + 24;

  const allText = 'git log --graph --oneline (HEAD -> main) ABOUT ' +
    rows.map(r => `${shortHash(r.message)} ${r.message} ${r.date}`).join(' ');
  const fontCss = await buildFontFaceCss(allText);

  const lineTop = 106;
  const lineBottom = lineTop + (rows.length - 1) * rowH;
  const lineLen = lineBottom - lineTop;

  let commitsSvg = '';
  rows.forEach((row, i) => {
    const y = lineTop + i * rowH;
    const hash = shortHash(row.message);
    const delay = (0.35 + i * 0.35).toFixed(2);
    const isHead = i === 0;
    const nodeFill = isHead ? p.squares[4] : p.squares[3];
    const headTag = isHead
      ? `<text x="192" y="${y + 5}" font-size="14" font-weight="700" fill="${p.squares[mode === 'dark' ? 4 : 3]}">(HEAD -> main)</text>`
      : '';
    const msgX = isHead ? 330 : 192;
    commitsSvg += `
      <g class="c-row" style="animation-delay:${delay}s">
        <rect x="64" y="${y - 7}" width="14" height="14" rx="3.5" fill="${nodeFill}" stroke="${p.card}" stroke-width="2"/>
        <text x="102" y="${y + 5}" font-size="14" font-weight="700" fill="${p.squares[mode === 'dark' ? 4 : 3]}">${hash}</text>
        ${headTag}
        <text x="${msgX}" y="${y + 5}" font-size="15" font-weight="400" fill="${p.text}">${esc(row.message)}</text>
        <text x="${W - 56}" y="${y + 5}" text-anchor="end" font-size="13" font-weight="400" fill="${p.muted}">${esc(row.date)}</text>
      </g>
    `;
  });

  const css = `
    .branch {
      stroke-dasharray: ${lineLen};
      stroke-dashoffset: 0;
      animation: drawBranch 12s cubic-bezier(.22,1,.36,1) infinite;
    }
    @keyframes drawBranch {
      0%, 4% { stroke-dashoffset: ${lineLen}; }
      26%, 86% { stroke-dashoffset: 0; }
      96%, 100% { stroke-dashoffset: ${lineLen}; }
    }
    .c-row {
      animation: rowIn 12s ease-out infinite;
    }
    @keyframes rowIn {
      0%, 4% { opacity: 0; transform: translateX(-10px); }
      14%, 86% { opacity: 1; transform: translateX(0); }
      96%, 100% { opacity: 0; transform: translateX(-10px); }
    }
  `;

  const body = `
    <text x="48" y="46" font-size="13" font-weight="700" fill="${p.muted}" letter-spacing="2">ABOUT</text>
    <text x="128" y="46" font-size="14" font-weight="400" fill="${p.squares[mode === 'dark' ? 4 : 3]}">$ git log --graph --oneline</text>
    <line x1="48" y1="66" x2="${W - 48}" y2="66" stroke="${p.border}" stroke-width="1"/>
    <line class="branch" x1="71" y1="${lineTop}" x2="71" y2="${lineBottom}" stroke="${p.squares[2]}" stroke-width="3" stroke-linecap="round"/>
    ${commitsSvg}
  `;

  return svgShell({ width: W, height: H, title: 'About — git log', css, body, p, fontCss });
}

// 3. STACK CARD (8 tiles per row)
async function renderStack(mode) {
  const p = config.palette[mode];
  const W = 1280;
  const cols = 8;
  const rows = Math.ceil(config.stack.length / cols);
  const tileW = 136;
  const tileH = 104;
  const gapX = 14;
  const gapY = 14;
  const totalW = cols * tileW + (cols - 1) * gapX;
  const x0 = Math.round((W - totalW) / 2);
  const y0 = 84;
  const H = y0 + rows * tileH + (rows - 1) * gapY + 38;

  const allText = 'STACK TOOLS & TECHNOLOGIES ' + config.stack.map(s => s.name).join(' ');
  const fontCss = await buildFontFaceCss(allText);

  let tiles = '';
  config.stack.forEach((item, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const x = x0 + c * (tileW + gapX);
    const y = y0 + r * (tileH + gapY);
    const delay = (0.12 + idx * 0.09).toFixed(2);
    const iconColor = mode === 'dark' ? p.squares[4] : p.squares[3];
    const iconSvg = getIconSvg(item.icon, iconColor, 34, x + (tileW - 34) / 2, y + 20);
    tiles += `
      <g class="tile" style="animation-delay:${delay}s">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="12" fill="${p.squares[0]}" stroke="${p.border}" stroke-width="1"/>
        ${iconSvg}
        <text x="${x + tileW / 2}" y="${y + 82}" text-anchor="middle" font-size="12.5" font-weight="700" fill="${p.text}">${esc(item.name)}</text>
      </g>
    `;
  });

  const css = `
    .tile {
      transform-box: fill-box;
      transform-origin: center;
      animation: flipIn 12s cubic-bezier(.22,1,.36,1) infinite;
    }
    @keyframes flipIn {
      0%, 2% { opacity: 0; transform: scaleX(0.1) translateY(6px); }
      14%, 86% { opacity: 1; transform: scaleX(1) translateY(0); }
      96%, 100% { opacity: 0; transform: scaleX(0.1) translateY(6px); }
    }
  `;

  const body = `
    <text x="48" y="46" font-size="13" font-weight="700" fill="${p.muted}" letter-spacing="2">STACK</text>
    <text x="128" y="46" font-size="14" font-weight="400" fill="${p.muted}">${config.stack.length} tools in my toolbox</text>
    <line x1="48" y1="64" x2="${W - 48}" y2="64" stroke="${p.border}" stroke-width="1"/>
    ${tiles}
  `;

  return svgShell({ width: W, height: H, title: 'Tech Stack', css, body, p, fontCss });
}

// 4. STATS CARD (half width: 630 x 330)
async function renderStats(mode) {
  const p = config.palette[mode];
  const W = 630, H = 330;
  const s = data.stats;
  const metrics = [
    { label: 'COMMITS', value: s.commits },
    { label: 'PRS', value: s.prs },
    { label: 'ISSUES', value: s.issues },
    { label: 'STARS', value: s.stars },
    { label: 'REPOS', value: s.repos }
  ];

  const allText = 'GITHUB STATS Sample data ' + metrics.map(m => `${m.label} ${m.value}`).join(' ');
  const fontCss = await buildFontFaceCss(allText);

  const maxLog = Math.max(1, ...metrics.map(m => Math.log10(Math.max(1, m.value) + 1)));
  const maxBlocks = 10;
  const bw = 64;
  const bh = 13;
  const bgap = 4;
  const bStep = bh + bgap;
  const baseline = 266;
  const slotW = (W - 88) / metrics.length;

  let towers = '';
  metrics.forEach((m, mi) => {
    const cx = 44 + mi * slotW + slotW / 2;
    const x = cx - bw / 2;
    const count = m.value <= 0
      ? 1
      : Math.max(2, Math.round((Math.log10(m.value + 1) / maxLog) * maxBlocks));

    for (let b = 0; b < count; b++) {
      const y = baseline - (b + 1) * bStep;
      const shadeIdx = Math.min(4, 1 + Math.floor((b / maxBlocks) * 4));
      const delay = (0.1 + mi * 0.14 + b * 0.06).toFixed(2);
      towers += `<rect class="blk" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw}" height="${bh}" rx="3.5" fill="${p.squares[shadeIdx]}" style="animation-delay:${delay}s"/>`;
    }

    const valY = baseline - count * bStep - 12;
    const numDelay = (0.25 + mi * 0.14 + count * 0.05).toFixed(2);
    towers += `
      <text class="val" x="${cx.toFixed(1)}" y="${valY.toFixed(1)}" text-anchor="middle" font-size="18" font-weight="700" fill="${p.text}" style="animation-delay:${numDelay}s">${m.value}</text>
      <text x="${cx.toFixed(1)}" y="294" text-anchor="middle" font-size="11.5" font-weight="700" fill="${p.muted}" letter-spacing="1">${m.label}</text>
    `;
  });

  const css = `
    .blk {
      animation: dropIn 11s cubic-bezier(.34,1.36,.64,1) infinite;
      transform-box: fill-box;
      transform-origin: center;
    }
    @keyframes dropIn {
      0%, 2% { opacity: 0; transform: translateY(-28px); }
      14%, 86% { opacity: 1; transform: translateY(0); }
      96%, 100% { opacity: 0; transform: translateY(-28px); }
    }
    .val {
      animation: fadeVal 11s ease-out infinite;
    }
    @keyframes fadeVal {
      0%, 6% { opacity: 0; }
      18%, 86% { opacity: 1; }
      96%, 100% { opacity: 0; }
    }
  `;

  const body = `
    <text x="36" y="42" font-size="13" font-weight="700" fill="${p.muted}" letter-spacing="2">STATS</text>
    ${sampleBadge(W - 126, 26, p)}
    <line x1="36" y1="60" x2="${W - 36}" y2="60" stroke="${p.border}" stroke-width="1"/>
    ${towers}
    <line x1="36" y1="${baseline + 4}" x2="${W - 36}" y2="${baseline + 4}" stroke="${p.border}" stroke-width="1.2"/>
  `;

  return svgShell({ width: W, height: H, title: 'GitHub Stats', css, body, p, fontCss });
}

// 5. LANGUAGES CARD (half width: 630 x 330, 10x10 grid = 100%)
async function renderLanguages(mode) {
  const p = config.palette[mode];
  const W = 630, H = 330;

  // Pick top 4 languages + Other, round to sum exactly to 100
  const top = data.languages.slice(0, 4);
  const restPct = data.languages.slice(4).reduce((s, l) => s + l.percent, 0);
  const items = [...top.map(l => ({ name: l.name, pct: l.percent }))];
  if (restPct > 0.5) items.push({ name: 'Other', pct: restPct });

  const sum = items.reduce((s, l) => s + l.pct, 0) || 1;
  let scaled = items.map(l => ({ name: l.name, raw: (l.pct / sum) * 100 }));
  let rounded = scaled.map(l => ({ name: l.name, count: Math.floor(l.raw), rem: l.raw - Math.floor(l.raw) }));
  let rem = 100 - rounded.reduce((s, l) => s + l.count, 0);
  rounded.sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < rem; i++) rounded[i % rounded.length].count++;
  const finalLangs = rounded.filter(l => l.count > 0).sort((a, b) => b.count - a.count);

  const paletteOrder = mode === 'dark'
    ? [p.squares[4], p.squares[3], p.squares[2], p.squares[1], p.muted]
    : [p.squares[4], p.squares[3], p.squares[2], p.squares[1], p.muted];

  const allText = 'LANGUAGES 1 square = 1% Sample data ' + finalLangs.map(l => `${l.name} ${l.count}%`).join(' ');
  const fontCss = await buildFontFaceCss(allText);

  const cells = [];
  finalLangs.forEach((l, li) => {
    const color = paletteOrder[li % paletteOrder.length];
    for (let k = 0; k < l.count; k++) cells.push(color);
  });

  const gx0 = 36, gy0 = 84;
  const cs = 17, cg = 4, step = cs + cg;
  let gridSvg = '';
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = gx0 + c * step;
    const y = gy0 + r * step;
    const delay = (0.08 + i * 0.018).toFixed(3);
    gridSvg += `<rect x="${x}" y="${y}" width="${cs}" height="${cs}" rx="3.5" fill="${p.squares[0]}"/>`;
    gridSvg += `<rect class="sq" x="${x}" y="${y}" width="${cs}" height="${cs}" rx="3.5" fill="${cells[i]}" style="animation-delay:${delay}s"/>`;
  }

  let legendSvg = '';
  finalLangs.forEach((l, li) => {
    const y = 104 + li * 36;
    const color = paletteOrder[li % paletteOrder.length];
    const delay = (0.2 + li * 0.14).toFixed(2);
    legendSvg += `
      <g class="leg" style="animation-delay:${delay}s">
        <rect x="286" y="${y - 12}" width="14" height="14" rx="3.5" fill="${color}"/>
        <text x="312" y="${y}" font-size="14" font-weight="700" fill="${p.text}">${esc(l.name)}</text>
        <text x="${W - 42}" y="${y}" text-anchor="end" font-size="14" font-weight="400" fill="${p.muted}">${l.count}%</text>
      </g>
    `;
  });

  const css = `
    .sq {
      animation: sqFill 11.5s ease-out infinite;
    }
    @keyframes sqFill {
      0%, 2% { opacity: 0; }
      10%, 86% { opacity: 1; }
      96%, 100% { opacity: 0; }
    }
    .leg {
      animation: legIn 11.5s ease-out infinite;
    }
    @keyframes legIn {
      0%, 4% { opacity: 0; transform: translateX(8px); }
      16%, 86% { opacity: 1; transform: translateX(0); }
      96%, 100% { opacity: 0; transform: translateX(8px); }
    }
  `;

  const body = `
    <text x="36" y="42" font-size="13" font-weight="700" fill="${p.muted}" letter-spacing="2">LANGUAGES</text>
    ${sampleBadge(W - 126, 26, p)}
    <line x1="36" y1="60" x2="${W - 36}" y2="60" stroke="${p.border}" stroke-width="1"/>
    ${gridSvg}
    <text x="36" y="308" font-size="11" font-weight="400" fill="${p.muted}">Each square = 1% of code</text>
    ${legendSvg}
  `;

  return svgShell({ width: W, height: H, title: 'Languages', css, body, p, fontCss });
}

// 6. STREAK CARD (1280 x 270)
async function renderStreak(mode) {
  const p = config.palette[mode];
  const W = 1280, H = 270;
  const c = data.contributions;
  const ls = c.longestStreak;
  const cs = c.currentStreak;

  const totalText = String(c.total);
  const curText = `${cs.length} days`;
  const longText = `${ls.length} days`;
  const curRange = cs.length > 0 ? `${formatDateShort(cs.start)} – ${formatDateShort(cs.end)}` : 'No active streak';
  const longRange = ls.length > 0 ? `${formatDateShort(ls.start)} – ${formatDateShort(ls.end)}` : '—';

  const allText = `STREAK CONTRIBUTION GRAPH Total Current Longest ${totalText} ${curText} ${longText} ${curRange} ${longRange} Sample data`;
  const fontCss = await buildFontFaceCss(allText);

  const weeks = c.weeks.slice(-53);
  const cell = 12.2;
  const gap = 3.2;
  const step = cell + gap;
  const gx0 = 44;
  const gy0 = 96;

  const levelMap = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4
  };

  let streakIdx = 0;
  let graphSvg = '';
  weeks.forEach((week, wi) => {
    week.contributionDays.forEach((day, di) => {
      const x = (gx0 + wi * step).toFixed(1);
      const y = (gy0 + di * step).toFixed(1);
      const lvl = levelMap[day.contributionLevel] ?? 0;
      const inLongest = ls.start && ls.end && day.date >= ls.start && day.date <= ls.end;
      graphSvg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.6" fill="${p.squares[lvl]}" opacity="${inLongest ? '0.35' : '1'}"/>`;
      if (inLongest) {
        const delay = (0.35 + streakIdx * 0.08).toFixed(2);
        streakIdx++;
        graphSvg += `<rect class="st-on" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.6" fill="${mode === 'dark' ? p.squares[4] : p.squares[3]}" stroke="${p.card}" stroke-width="0.6" style="animation-delay:${delay}s"/>`;
      }
    });
  });

  const statX = 918;
  const css = `
    .st-on {
      animation: streakLight 13s ease-in-out infinite;
    }
    @keyframes streakLight {
      0%, 4% { opacity: 0; }
      14%, 84% { opacity: 1; }
      95%, 100% { opacity: 0; }
    }
    .st-stat {
      animation: stFade 13s ease-out infinite;
    }
    @keyframes stFade {
      0%, 6% { opacity: 0; transform: translateY(6px); }
      18%, 85% { opacity: 1; transform: translateY(0); }
      95%, 100% { opacity: 0; transform: translateY(6px); }
    }
  `;

  const body = `
    <text x="44" y="42" font-size="13" font-weight="700" fill="${p.muted}" letter-spacing="2">STREAK</text>
    <text x="128" y="42" font-size="13" font-weight="400" fill="${p.muted}">Last 12 months · longest streak highlighted</text>
    ${sampleBadge(W - 140, 26, p)}
    <line x1="44" y1="60" x2="${W - 44}" y2="60" stroke="${p.border}" stroke-width="1"/>

    <g>${graphSvg}</g>

    <line x1="${statX - 30}" y1="84" x2="${statX - 30}" y2="230" stroke="${p.border}" stroke-width="1"/>

    <g class="st-stat" style="animation-delay:0.15s">
      <text x="${statX}" y="102" font-size="11" font-weight="700" fill="${p.muted}" letter-spacing="1.5">TOTAL CONTRIBUTIONS</text>
      <text x="${statX}" y="128" font-size="24" font-weight="700" fill="${p.text}">${totalText}</text>
    </g>

    <g class="st-stat" style="animation-delay:0.35s">
      <text x="${statX}" y="160" font-size="11" font-weight="700" fill="${p.muted}" letter-spacing="1.5">CURRENT STREAK</text>
      <text x="${statX}" y="185" font-size="20" font-weight="700" fill="${p.squares[mode === 'dark' ? 4 : 3]}">${curText}</text>
      <text x="${statX + 128}" y="183" font-size="12" font-weight="400" fill="${p.muted}">${esc(curRange)}</text>
    </g>

    <g class="st-stat" style="animation-delay:0.55s">
      <text x="${statX}" y="214" font-size="11" font-weight="700" fill="${p.muted}" letter-spacing="1.5">LONGEST STREAK</text>
      <text x="${statX}" y="238" font-size="20" font-weight="700" fill="${p.squares[mode === 'dark' ? 4 : 3]}">${longText}</text>
      <text x="${statX + 128}" y="236" font-size="12" font-weight="400" fill="${p.muted}">${esc(longRange)}</text>
    </g>
  `;

  return svgShell({ width: W, height: H, title: 'Contribution Streak', css, body, p, fontCss });
}

// 7. PROJECTS HEADING CARD (1280 x 72)
async function renderProjectsHeading(mode) {
  const p = config.palette[mode];
  const W = 1280, H = 72;
  const fontCss = await buildFontFaceCss('PROJECTS Selected repositories');
  let dots = '';
  for (let i = 0; i < 4; i++) {
    dots += `<rect x="${W - 44 - (3 - i) * 18}" y="30" width="12" height="12" rx="3" fill="${p.squares[1 + i]}" class="pd" style="animation-delay:${(i * 0.12).toFixed(2)}s"/>`;
  }
  const css = `
    .pd { animation: pdPop 12s ease-out infinite; }
    @keyframes pdPop {
      0%, 2% { opacity: 0.15; }
      14%, 86% { opacity: 1; }
      96%, 100% { opacity: 0.15; }
    }
  `;
  const body = `
    <text x="44" y="42" font-size="13" font-weight="700" fill="${p.muted}" letter-spacing="2">PROJECTS</text>
    <text x="150" y="42" font-size="13.5" font-weight="400" fill="${p.muted}">Selected repositories · click any card to open</text>
    ${dots}
  `;
  return svgShell({ width: W, height: H, title: 'Projects', css, body, p, fontCss });
}

// 8. PROJECT CARD (630 x 195)
async function renderProject(proj, idx, mode) {
  const p = config.palette[mode];
  const W = 630, H = 195;
  const allText = `${proj.name} ${proj.description} ${proj.language} ${proj.tags.join(' ')} →`;
  const fontCss = await buildFontFaceCss(allText);

  const lines = wrapText(proj.description, 56).slice(0, 2);
  let descSvg = '';
  lines.forEach((ln, li) => {
    descSvg += `<text x="32" y="${90 + li * 23}" font-size="13.5" font-weight="400" fill="${p.muted}">${esc(ln)}</text>`;
  });

  let tagX = 32;
  let tagsSvg = '';
  proj.tags.slice(0, 3).forEach((t) => {
    const tw = Math.max(58, t.length * 8.2 + 22);
    tagsSvg += `
      <rect x="${tagX}" y="144" width="${tw}" height="26" rx="7" fill="${p.squares[0]}" stroke="${p.border}" stroke-width="1"/>
      <text x="${tagX + tw / 2}" y="161" text-anchor="middle" font-size="11.5" font-weight="700" fill="${p.text}">${esc(t)}</text>
    `;
    tagX += tw + 8;
  });

  const delay = (idx * 0.15).toFixed(2);
  const css = `
    .p-in { animation: pSlide 12s ease-out infinite; animation-delay: ${delay}s; }
    @keyframes pSlide {
      0%, 3% { opacity: 0; transform: translateY(8px); }
      14%, 86% { opacity: 1; transform: translateY(0); }
      96%, 100% { opacity: 0; transform: translateY(8px); }
    }
  `;

  const body = `
    <g class="p-in">
      <rect x="32" y="34" width="14" height="14" rx="3.5" fill="${p.squares[mode === 'dark' ? 4 : 3]}"/>
      <text x="56" y="47" font-size="19" font-weight="700" fill="${p.text}">${esc(proj.name)}</text>
      <text x="${W - 32}" y="47" text-anchor="end" font-size="16" font-weight="700" fill="${p.squares[mode === 'dark' ? 4 : 3]}">→</text>
      ${descSvg}
      ${tagsSvg}
      <circle cx="${W - 94}" cy="157" r="5.5" fill="${proj.languageColor || p.squares[3]}"/>
      <text x="${W - 82}" y="161" font-size="12.5" font-weight="700" fill="${p.muted}">${esc(proj.language)}</text>
    </g>
  `;

  return svgShell({ width: W, height: H, title: proj.name, css, body, p, fontCss });
}

// 9. LINK BUTTON (300 x 88)
async function renderLink(link, idx, mode) {
  const p = config.palette[mode];
  const W = 300, H = 88;
  const allText = `${link.label} ${link.handle}`;
  const fontCss = await buildFontFaceCss(allText);
  const iconColor = mode === 'dark' ? p.squares[4] : p.squares[3];
  const iconSvg = getIconSvg(link.icon, iconColor, 26, 26, 31);
  const delay = (idx * 0.12).toFixed(2);
  const css = `
    .lk { animation: lkPop 11s ease-out infinite; animation-delay: ${delay}s; }
    @keyframes lkPop {
      0%, 2% { opacity: 0; transform: translateY(6px); }
      14%, 86% { opacity: 1; transform: translateY(0); }
      96%, 100% { opacity: 0; transform: translateY(6px); }
    }
  `;
  const handle = link.handle.length > 22 ? link.handle.slice(0, 21) + '…' : link.handle;
  const body = `
    <g class="lk">
      <rect x="16" y="21" width="46" height="46" rx="10" fill="${p.squares[0]}" stroke="${p.border}" stroke-width="1"/>
      ${iconSvg}
      <text x="76" y="40" font-size="15" font-weight="700" fill="${p.text}">${esc(link.label)}</text>
      <text x="76" y="60" font-size="11.5" font-weight="400" fill="${p.muted}">${esc(handle)}</text>
    </g>
  `;
  return svgShell({ width: W, height: H, title: link.label, css, body, p, fontCss });
}

// 10. FOOTER CARD (1280 x 118)
async function renderFooter(mode) {
  const p = config.palette[mode];
  const W = 1280, H = 118;
  const fontCss = await buildFontFaceCss('$ git push origin main Everything up-to-date');

  const count = 42;
  const cs = 14, cg = 5, step = cs + cg;
  const x0 = 44;
  let barSvg = '';
  for (let i = 0; i < count; i++) {
    const x = x0 + i * step;
    const delay = (0.3 + i * 0.045).toFixed(3);
    const shade = p.squares[i > 34 ? 4 : i > 18 ? 3 : 2];
    barSvg += `<rect x="${x}" y="66" width="${cs}" height="${cs}" rx="3.5" fill="${p.squares[0]}"/>`;
    barSvg += `<rect class="fb" x="${x}" y="66" width="${cs}" height="${cs}" rx="3.5" fill="${shade}" style="animation-delay:${delay}s"/>`;
  }

  const css = `
    .fb {
      animation: barFill 11s ease-out infinite;
    }
    @keyframes barFill {
      0%, 2% { opacity: 0; }
      10%, 86% { opacity: 1; }
      96%, 100% { opacity: 0; }
    }
    .ft-done {
      animation: doneIn 11s ease-out infinite;
    }
    @keyframes doneIn {
      0%, 22% { opacity: 0; }
      30%, 86% { opacity: 1; }
      96%, 100% { opacity: 0; }
    }
  `;

  const body = `
    <text x="44" y="42" font-size="15" font-weight="700" fill="${p.squares[mode === 'dark' ? 4 : 3]}">$</text>
    <text x="64" y="42" font-size="15" font-weight="700" fill="${p.text}">git push origin main</text>
    <text class="ft-done" x="${W - 44}" y="42" text-anchor="end" font-size="14" font-weight="700" fill="${p.squares[mode === 'dark' ? 4 : 3]}">Everything up-to-date</text>
    ${barSvg}
    <text class="ft-done" x="${W - 44}" y="79" text-anchor="end" font-size="12" font-weight="400" fill="${p.muted}">100% done</text>
  `;

  return svgShell({ width: W, height: H, title: 'git push origin main', css, body, p, fontCss });
}

// Generate all cards
await fs.mkdir(CARDS_DIR, { recursive: true });

const jobs = [];
for (const mode of ['light', 'dark']) {
  jobs.push(['header', mode, () => renderHeader(mode)]);
  jobs.push(['about', mode, () => renderAbout(mode)]);
  jobs.push(['stack', mode, () => renderStack(mode)]);
  jobs.push(['stats', mode, () => renderStats(mode)]);
  jobs.push(['languages', mode, () => renderLanguages(mode)]);
  jobs.push(['streak', mode, () => renderStreak(mode)]);
  jobs.push(['projects-heading', mode, () => renderProjectsHeading(mode)]);
  config.projects.forEach((proj, idx) => {
    jobs.push([`project-${idx}`, mode, () => renderProject(proj, idx, mode)]);
  });
  config.links.forEach((link, idx) => {
    jobs.push([`link-${idx}`, mode, () => renderLink(link, idx, mode)]);
  });
  jobs.push(['footer', mode, () => renderFooter(mode)]);
}

for (const [name, mode, fn] of jobs) {
  const svg = await fn();
  const out = path.join(CARDS_DIR, `${name}-${mode}.svg`);
  await fs.writeFile(out, svg, 'utf8');
}

// Generate README.md with <picture> prefers-color-scheme
function picture(name, alt, width) {
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg" />
  <img alt="${esc(alt)}" src="profile/cards/${name}-light.svg" width="${width}" />
</picture>`;
}

const readme = `<div align="center">

${picture('header', `${config.fullName} — ${config.role}`, '100%')}

<br/>

${picture('about', 'About — git log', '100%')}

<br/>

${picture('stack', 'Tech Stack', '100%')}

<br/>

${picture('stats', 'GitHub Stats', '49%')}
${picture('languages', 'Top Languages', '49%')}

<br/>

${picture('streak', 'Contribution Streak', '100%')}

<br/>

${picture('projects-heading', 'Projects', '100%')}

<a href="${config.projects[0].url}">${picture('project-0', config.projects[0].name, '49%')}</a>
<a href="${config.projects[1].url}">${picture('project-1', config.projects[1].name, '49%')}</a>

<a href="${config.projects[2].url}">${picture('project-2', config.projects[2].name, '49%')}</a>
<a href="${config.projects[3].url}">${picture('project-3', config.projects[3].name, '49%')}</a>

<br/>

${config.links.map((l, i) => `<a href="${l.url}">${picture(`link-${i}`, l.label, '23%')}</a>`).join('\n')}

<br/>

${picture('footer', 'git push origin main — Everything up-to-date', '100%')}

</div>
`;

await fs.writeFile(path.join(ROOT, 'README.md'), readme, 'utf8');
console.log(`Rendered ${jobs.length} SVG cards (${data.isSample ? 'sample data' : 'live GitHub data'}) and updated README.md.`);
