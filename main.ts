// news-image-20261127-v3: Friday 27 November 2026 world news, one image.
// v3 reworks the v2 layout only (clearer sections, framed medium cards,
// bigger scenes, no per-card source lines); all 40 stories and data unchanged.
// Font pass 27 Nov 2026: faux-bold display faces (masthead, big/medium
// headlines, big numbers, section titles), tighter body tracking in the
// medium cards (adv 11 vs 12) so no body line overruns its 196px card,
// values lifted 2px in the numbers strip so labels no longer touch them,
// briefs tightened to adv 11 so the longest lines stay inside the margin.
// No story text, counts, layout grid or colours changed.
// A newspaper front page: masthead, big-numbers strip, region bar, 3 big
// illustrated stories, 10 medium illustrated stories, 27 one-line briefs,
// a story-locator map, a UTC timeline, a DATE CHECK strip and a source
// footer. Every story is dated 27 Nov 2026 and verified against wire
// reports. Node 22, standard library only. Deterministic: no clock,
// no randomness; two runs write identical bytes.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

export const W = 1024;
export const H = 1024;

// ---- colours (cream paper, navy, dark red, gold) ----
const PAPER = [245, 238, 221];
const INK = [27, 42, 74];
const NAVY = [22, 35, 63];
const NAVY2 = [30, 58, 95];
const RED = [178, 39, 30];
const RED2 = [200, 60, 45];
const GOLD = [217, 164, 65];
const GOLD2 = [232, 184, 75];
const TEAL = [20, 74, 90];
const TEAL2 = [16, 58, 72];
const LAND = [232, 220, 192];
const GREY = [90, 90, 90];
const GREY2 = [120, 118, 110];
const WHITE = [255, 255, 255];
const BLACK = [20, 20, 20];
const CREAM2 = [250, 244, 230];
const RULE = [190, 180, 160];

// ---- framebuffer ----
const fb = new Uint8Array(W * H * 3);
function fill(c) {
  for (let i = 0; i < W * H; i++) {
    fb[i * 3] = c[0]; fb[i * 3 + 1] = c[1]; fb[i * 3 + 2] = c[2];
  }
}
function px(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  fb[i] = c[0]; fb[i + 1] = c[1]; fb[i + 2] = c[2];
}
function rect(x, y, w, h, c) {
  const x0 = Math.max(0, x), y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w), y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) px(xx, yy, c);
  }
}
function hline(x, y, w, c) { rect(x, y, w, 1, c); }
function vline(x, y, h, c) { rect(x, y, 1, h, c); }
function box(x, y, w, h, c) {
  hline(x, y, w, c); hline(x, y + h - 1, w, c);
  vline(x, y, h, c); vline(x + w - 1, y, h, c);
}
function line(x0, y0, x1, y1, c) {
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy, x = x0, y = y0;
  for (;;) {
    px(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
}
function circle(cx, cy, r, c) {
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y <= r * r) px(cx + x, cy + y, c);
    }
  }
}
function disc(cx, cy, r, c) { circle(cx, cy, r, c); }
function ring(cx, cy, r, c) {
  for (let a = 0; a < 360; a += 2) {
    const t = (a * Math.PI) / 180;
    px(Math.round(cx + r * Math.cos(t)), Math.round(cy + r * Math.sin(t)), c);
  }
}
function tri(x0, y0, x1, y1, x2, y2, c) {
  const minX = Math.max(0, Math.min(x0, x1, x2)), maxX = Math.min(W - 1, Math.max(x0, x1, x2));
  const minY = Math.max(0, Math.min(y0, y1, y2)), maxY = Math.min(H - 1, Math.max(y0, y1, y2));
  const d = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
  if (d === 0) return;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const a = ((x1 - x) * (y2 - y) - (y1 - y) * (x2 - x)) / d;
      const b = ((x2 - x) * (y0 - y) - (y2 - y) * (x0 - x)) / d;
      const g = 1 - a - b;
      if (a >= 0 && b >= 0 && g >= 0) px(x, y, c);
    }
  }
}

// ---- 5x7 bitmap font, hand-drawn here: 7 rows of 5 bits each ----
// '#' is ink, '.' is blank. Lowercase sits on rows 2..6 (x-height 5).
const FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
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
  a: ['00000', '00000', '01110', '00001', '01111', '10001', '01111'],
  b: ['10000', '10000', '11110', '10001', '10001', '10001', '11110'],
  c: ['00000', '00000', '01110', '10000', '10000', '10001', '01110'],
  d: ['00001', '00001', '01111', '10001', '10001', '10001', '01111'],
  e: ['00000', '00000', '01110', '10001', '11111', '10000', '01110'],
  f: ['00110', '01001', '01000', '11110', '01000', '01000', '01000'],
  g: ['00000', '01111', '10001', '10001', '01111', '00001', '01110'],
  h: ['10000', '10000', '11110', '10001', '10001', '10001', '10001'],
  i: ['00100', '00000', '01100', '00100', '00100', '00100', '01110'],
  j: ['00010', '00000', '00110', '00010', '00010', '00010', '01100'],
  k: ['10000', '10000', '10010', '10100', '11000', '10100', '10010'],
  l: ['01100', '00100', '00100', '00100', '00100', '00100', '01110'],
  m: ['00000', '00000', '11010', '10101', '10101', '10101', '10101'],
  n: ['00000', '00000', '11110', '10001', '10001', '10001', '10001'],
  o: ['00000', '00000', '01110', '10001', '10001', '10001', '01110'],
  p: ['00000', '11110', '10001', '10001', '11110', '10000', '10000'],
  q: ['00000', '00000', '01111', '10001', '10001', '01111', '00001'],
  r: ['00000', '00000', '10110', '11001', '10000', '10000', '10000'],
  s: ['00000', '00000', '01111', '10000', '01110', '00001', '11110'],
  t: ['01000', '01000', '11110', '01000', '01000', '01000', '00110'],
  u: ['00000', '00000', '10001', '10001', '10001', '10011', '01101'],
  v: ['00000', '00000', '10001', '10001', '10001', '01010', '00100'],
  w: ['00000', '00000', '10001', '10101', '10101', '10101', '01010'],
  x: ['00000', '00000', '10001', '01010', '00100', '01010', '10001'],
  y: ['00000', '00000', '10001', '10001', '01111', '00001', '01110'],
  z: ['00000', '00000', '11111', '00010', '00100', '01000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '01100', '01100'],
  ',': ['.....', '.....', '.....', '.....', '01100', '00100', '01000'],
  ':': ['.....', '01100', '01100', '.....', '01100', '01100', '.....'],
  ';': ['.....', '01100', '01100', '.....', '01100', '00100', '01000'],
  "'": ['00100', '00100', '01000', '.....', '.....', '.....', '.....'],
  '"': ['01010', '01010', '.....', '.....', '.....', '.....', '.....'],
  '!': ['00100', '00100', '00100', '00100', '00100', '.....', '00100'],
  '?': ['01110', '10001', '00001', '00110', '00100', '.....', '00100'],
  '-': ['.....', '.....', '.....', '11111', '.....', '.....', '.....'],
  '–': ['.....', '.....', '.....', '11111', '.....', '.....', '.....'],
  '—': ['.....', '.....', '.....', '11111', '.....', '.....', '.....'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  '+': ['.....', '00100', '00100', '11111', '00100', '00100', '.....'],
  $: ['00100', '01111', '10100', '01110', '00101', '11110', '00100'],
  '€': ['00110', '01001', '11100', '11100', '01000', '01001', '00110'],
  '£': ['00110', '01000', '01000', '11110', '01000', '01000', '11111'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
  '·': ['.....', '.....', '.....', '.....', '01100', '01100', '.....'],
  '×': ['.....', '.....', '10001', '01110', '01110', '10001', '.....'],
  '•': ['.....', '.....', '01110', '01110', '01110', '.....', '.....'],
  '#': ['01010', '01010', '11111', '01010', '11111', '01010', '01010'],
  '=': ['.....', '.....', '11111', '.....', '11111', '.....', '.....'],
  _: ['.....', '.....', '.....', '.....', '.....', '.....', '11111'],
  '@': ['01110', '10001', '10111', '10101', '10110', '10000', '01110'],
  '<': ['00010', '00100', '01000', '10000', '01000', '00100', '00010'],
  '>': ['01000', '00100', '00010', '00001', '00010', '00100', '01000'],
  '*': ['.....', '00100', '10101', '01110', '10101', '00100', '.....'],
};
const FALLBACK = FONT['?'];

// ---- text ----
function glyph(ch) { return FONT[ch] || FALLBACK; }
// Text options: adv = advance per glyph in px (default 6*sc, i.e. 1*sc
// tracking); bold = faux-bold, redraws each glyph 1px to the right
// (sc >= 2 only, so the 1px stroke stays inside the tracking gap).
function textW(s, sc, o) {
  if (!s.length) return 0;
  const adv = (o && o.adv) || 6 * sc;
  return (s.length - 1) * adv + 5 * sc + (o && o.bold && sc >= 2 ? 1 : 0);
}
function drawText(x, y, s, sc, c, o) {
  const adv = (o && o.adv) || 6 * sc;
  const bold = !!(o && o.bold && sc >= 2);
  let cx = x;
  for (const ch of s) {
    const g = glyph(ch);
    for (let r = 0; r < 7; r++) {
      for (let col = 0; col < 5; col++) {
        if (g[r][col] === '1') {
          rect(cx + col * sc, y + r * sc, sc, sc, c);
          if (bold) rect(cx + col * sc + 1, y + r * sc, sc, sc, c);
        }
      }
    }
    cx += adv;
  }
  return cx;
}
function drawTextC(x, y, w, s, sc, c, o) {
  drawText(x + Math.floor((w - textW(s, sc, o)) / 2), y, s, sc, c, o);
}
// Greedy word wrap into lines no wider than maxW (at scale sc).
function wrap(s, maxW, sc, o) {
  const words = s.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (textW(test, sc, o) <= maxW || !cur) cur = test;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}
// Wrap that may split a single long word across lines.
function wrapHard(s, maxW, sc, o) {
  const out = [];
  for (const line of wrap(s, maxW, sc, o)) {
    if (textW(line, sc, o) <= maxW) { out.push(line); continue; }
    let cur = '';
    for (const ch of line) {
      if (textW(cur + ch, sc, o) > maxW && cur) { out.push(cur); cur = ch; }
      else cur += ch;
    }
    if (cur) out.push(cur);
  }
  return out;
}

// ---- PNG encoder (zlib + CRC32, written here) ----
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), data])), 8 + data.length);
  return out;
}
function pngBytes() {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(fb.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

// ---- the day's news: 40 stories, every one dated Friday 27 November 2026 ----
// Sources are the wires/outlets that reported each item on 27 Nov.
// Tags: OFFICIAL = on the record; CONFIRMED = 2+ wires; REPORTED = named
// outlet; CLAIM = one side's account, unverified.
const BIG = [
  {
    n: 1, place: 'BRUSSELS', tag: 'CONFIRMED', src: 'Euronews · Reuters',
    head: ['EU SUMMIT', 'COLLAPSES'],
    body: "No deal in 14 hours. €45bn Ukraine loan blocked.",
  },
  {
    n: 2, place: 'KUWAIT', tag: 'CLAIM', src: 'CBS · Fox News',
    head: ['IRAN DENIES', 'DRONE ATTACK'],
    body: "Tehran denies any role; two Italians dead in strike.",
  },
  {
    n: 3, place: 'WELLINGTON', tag: 'OFFICIAL', src: 'Reuters',
    head: ['NZ COALITION', 'ONE SEAT SHORT'],
    body: '65 of 130 seats. Luxon seeks a partner.',
  },
];
const MED = [
  { n: 4, place: 'FUJIAN', tag: 'REPORTED', src: 'Reuters',
    head: ['China drills', 'Taiwan landing'], body: ['Images show the', 'bridge drill.'] },
  { n: 5, place: 'SEOUL', tag: 'OFFICIAL', src: 'Reuters',
    head: ['Seoul returns', 'six N. Koreans'], body: ['Six rescued;', 'one stays.'] },
  { n: 6, place: 'TOKYO', tag: 'CONFIRMED', src: 'AP · Reuters',
    head: ['Asia shares rise', 'Kospi +2.2%'], body: ['Shares climb in', 'morning trade.'] },
  { n: 7, place: 'LONDON', tag: 'REPORTED', src: 'Reuters',
    head: ['Tube strike', 'halts two lines'], body: ['Two lines halted', 'until midday.'] },
  { n: 8, place: 'SWEDEN', tag: 'REPORTED', src: 'Wire reports',
    head: ['Sweden summons', 'Russian envoy'], body: ['Envoy called in', 'over airspace.'] },
  { n: 9, place: 'GAZA', tag: 'CONFIRMED', src: 'Al Jazeera',
    head: ['Israeli strikes', 'kill 10 in Gaza'], body: ['Ten killed as', 'strikes hit Gaza'] },
  { n: 10, place: 'JAZAN', tag: 'REPORTED', src: 'Wire reports',
    head: ['Houthi strike', 'Saudi refinery'], body: ['One worker killed', 'in the attack.'] },
  { n: 11, place: 'NAIROBI', tag: 'OFFICIAL', src: 'Wire reports',
    head: ['Kenya court', 'Ebola centre'], body: ['Court blocks', 'US-funded centre'] },
  { n: 12, place: 'DHAKA', tag: 'REPORTED', src: 'Wire reports',
    head: ['Hasina return', 'rattles India'], body: ['Return rattles', 'New Delhi.'] },
  { n: 13, place: 'PARIS', tag: 'CONFIRMED', src: 'Wire reports',
    head: ['AFP hit by', 'cyberattack'], body: ['Platform shut', 'after intrusion.'] },
];
const BRIEFS = [
  'US: storms cut power to 900,000',
  'Miami: FedEx jet veers off runway',
  'US: $622m for Ukraine F-16s',
  "US: Nvidia chief 'needs no clemency'",
  'Canada: student rules tightened',
  'Mexico: protests US TV-host refusal',
  'Brazil: Bradesco chief to be minister',
  'LatAm: Goldman sees growth at 1.6%',
  'France: Depardieu sex-charge trial',
  'France: Le Pen attacks EU budget',
  'Italy: summons Ukraine envoy',
  'Kyiv: Russian drones kill 3, wound 10',
  'Kyiv: Zelenskyy warns of mass attack',
  'Ukraine drones hit fertilizer plant',
  'Russia: tanks hit at oil depot',
  'Congo: Ebola passes 12,000 cases',
  'Kenya: cult leader terror verdict',
  'Guinea: Conakry clean-up ordered',
  'Turkey: defence pact signed with Saudi',
  'Yemen: Sanaa clashes; toll past 13,000',
  "India: rejects US 'overcapacity' claim",
  'Sri Lanka: mass grave revives search',
  'Japan: $353bn five-year defence plan',
  'S. Korea: exports seen +96.8% in Nov',
  'Indonesia: daycare chief jailed 9 yrs',
  'Australia: sanctions two over Iran',
  'Christchurch: NZ 131-4 at tea v India',
];
// Big-numbers strip: every number verified on 27 Nov.
const NUMBERS = [
  { v: '65/130', l: 'NZ SEATS' },
  { v: '+2.2%', l: 'KOSPI AM' },
  { v: '€45bn', l: 'UKRAINE LOAN' },
  { v: '$353bn', l: 'JAPAN PLAN' },
  { v: '12,000', l: 'EBOLA CASES' },
  { v: '96.8%', l: 'KOREA EXPORTS' },
];
// Region bar: 10 regions, counts sum to exactly 40.
const REGIONS = [
  ['EUROPE', 6, [27, 79, 114]],
  ['MIDDLE EAST', 5, [146, 43, 33]],
  ['E & SE ASIA', 6, [20, 90, 50]],
  ['N. AMERICA', 5, [125, 102, 8]],
  ['LATIN AM.', 3, [108, 52, 131]],
  ['RUSSIA-UKR.', 4, [46, 64, 83]],
  ['AFRICA', 4, [21, 90, 101]],
  ['S. ASIA', 3, [26, 82, 118]],
  ['OCEANIA', 3, [17, 122, 101]],
  ['GLOBAL', 1, [90, 90, 90]],
];
// UTC timeline (times as reported, 27 Nov).
const TIMELINE = [
  ['00:29', 'EU summit ends'],
  ['02:14', 'Zelenskyy warns'],
  ['02:29', 'Iran denies strike'],
  ['03:13', 'Hasakah condemned'],
  ['04:05', 'Daycare jailed'],
  ['04:44', 'Six Koreans return'],
];
// News deliberately left out: it happened on an earlier day.
const DATECHECK = 'DATE CHECK — LEFT OUT (EARLIER): 26 NOV Kim Jong Un nuclear tour · FIFA cyberattack · Argentina bank vote · 25 NOV Cairo tanker crash · Hormuz mine claims · Shenzhou-24 docks';
const FOOTER_SRC = 'AP · REUTERS · AFP · EURONEWS · FOX · CBS · AL JAZEERA · ARAB NEWS · LATINFINANCE';

// ---- polygon fill (scanline) for the map ----
function poly(pts, c) {
  let minY = Infinity, maxY = -Infinity;
  for (const p of pts) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
  for (let y = Math.max(0, minY); y <= Math.min(H - 1, maxY); y++) {
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        xs.push(Math.round(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0])));
      }
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.max(0, xs[k]); x <= Math.min(W - 1, xs[k + 1]); x++) px(x, y, c);
    }
  }
}
function polyAt(ox, oy, pts, c) {
  poly(pts.map(p => [ox + p[0], oy + p[1]]), c);
}

// ---- flat vector scenes, drawn in code. Each draws inside (x,y,w,h). ----
function scene(n, x, y, w, h) {
  const cx = x + Math.floor(w / 2), cy = y + Math.floor(h / 2);
  if (n === 1) { // EU summit: circle of stars over a table
    rect(x, y, w, h, NAVY2);
    for (let k = 0; k < 12; k++) {
      const a = (k * 30 * Math.PI) / 180;
      disc(Math.round(cx + 34 * Math.cos(a)), Math.round(y + 34 + 22 * Math.sin(a)), 3, GOLD2);
    }
    rect(x, y + h - 18, w, 18, [120, 82, 50]);
    rect(x + 14, y + h - 34, 16, 16, [27, 79, 114]);
    rect(x + 40, y + h - 34, 16, 16, [178, 39, 30]);
    rect(x + 66, y + h - 34, 16, 16, [20, 90, 50]);
    drawText(x + 8, y + 4, 'EU', 2, GOLD2);
  } else if (n === 2) { // drone over a facility
    rect(x, y, w, h, TEAL2);
    rect(x + 10, y + h - 26, 60, 26, [150, 150, 150]);
    rect(x + 80, y + h - 18, 40, 18, [110, 110, 110]);
    tri(x + 130, y + h - 26, x + 150, y + h - 50, x + 170, y + h - 26, [200, 120, 40]);
    rect(cx - 16, y + 14, 32, 8, BLACK);
    line(cx - 26, y + 10, cx + 26, y + 10, WHITE);
    line(cx - 26, y + 26, cx + 26, y + 26, WHITE);
    disc(cx - 26, y + 10, 4, WHITE); disc(cx + 26, y + 10, 4, WHITE);
    disc(cx - 26, y + 26, 4, WHITE); disc(cx + 26, y + 26, 4, WHITE);
    tri(cx - 6, y + 34, cx + 6, y + 34, cx, y + 48, [230, 120, 30]);
  } else if (n === 3) { // ballot box, 65/130
    rect(x, y, w, h, CREAM2);
    rect(cx - 34, y + 18, 68, 44, WHITE); box(cx - 34, y + 18, 68, 44, INK);
    rect(cx - 20, y + 26, 40, 5, INK);
    line(cx - 26, y + 44, cx - 14, y + 56, [20, 120, 60]);
    line(cx - 14, y + 56, cx + 22, y + 30, [20, 120, 60]);
    rect(x + 10, y + h - 12, w - 20, 6, [200, 200, 200]);
    rect(x + 10, y + h - 12, Math.floor((w - 20) / 2), 6, NAVY);
  } else if (n === 4) { // landing drill: ship and floating bridge (h=40)
    rect(x, y, w, h, [140, 190, 210]);
    rect(x, y, w, 10, [120, 170, 110]);
    rect(x, y + 22, w, h - 22, [40, 110, 160]);
    rect(x + 8, y + 24, 60, 10, [90, 90, 90]);
    rect(x + 28, y + 14, 20, 10, [120, 120, 120]);
    for (let k = 0; k < 4; k++) rect(x + 88 + k * 22, y + 28, 18, 6, [220, 200, 140]);
  } else if (n === 5) { // boat returning home (h=40)
    rect(x, y, w, h, [160, 200, 220]);
    rect(x, y + h - 22, w, 22, [40, 110, 160]);
    line(x + 10, y + h - 22, x + w - 10, y + h - 22, WHITE);
    rect(cx - 26, y + h - 16, 52, 12, WHITE);
    tri(cx - 26, y + h - 16, cx - 26, y + h - 28, cx - 12, y + h - 16, WHITE);
    line(cx + 8, y + 6, cx + 8, y + h - 16, BLACK);
    rect(cx + 8, y + 6, 22, 12, WHITE);
    disc(cx + 19, y + 12, 4, RED2); disc(cx + 19, y + 16, 4, [40, 80, 160]);
  } else if (n === 6) { // market bars rising (h=40)
    rect(x, y, w, h, WHITE);
    const base = y + h - 8;
    rect(x + 14, base - 8, 18, 8, [30, 140, 70]);
    rect(x + 40, base - 14, 18, 14, [30, 140, 70]);
    rect(x + 66, base - 20, 18, 20, [30, 140, 70]);
    rect(x + 92, base - 26, 18, 26, [30, 140, 70]);
    line(x + 12, base - 28, x + 110, base - 32, RED2);
    tri(x + 110, base - 32, x + 100, base - 32, x + 110, base - 24, RED2);
    hline(x + 6, base, w - 12, INK);
  } else if (n === 7) { // Tube train in a tunnel (h=40)
    rect(x, y, w, h, TEAL2);
    disc(cx, y + h, 26, BLACK);
    rect(cx - 24, y + 12, 48, 20, RED);
    rect(cx - 19, y + 17, 16, 8, [200, 230, 240]);
    rect(cx + 3, y + 17, 16, 8, [200, 230, 240]);
    disc(cx - 14, y + 29, 3, GOLD2); disc(cx + 14, y + 29, 3, GOLD2);
    hline(x + 6, y + h - 4, w - 12, GREY2);
  } else if (n === 8) { // embassy building and flag (h=40)
    rect(x, y, w, h, CREAM2);
    line(x + 8, y + 4, x + 8, y + 20, BLACK);
    rect(x + 8, y + 4, 20, 12, [0, 90, 160]);
    rect(x + 8, y + 9, 20, 3, GOLD2);
    rect(x + 16, y + 4, 3, 12, GOLD2);
    tri(x + 30, y + 6, cx, y + 16, x + w - 10, y + 6, NAVY);
    rect(x + 34, y + 16, 10, h - 22, NAVY);
    rect(cx - 5, y + 16, 10, h - 22, NAVY);
    rect(x + w - 44, y + 16, 10, h - 22, NAVY);
    rect(x + 12, y + h - 6, w - 24, 4, GREY);
  } else if (n === 9) { // buildings and smoke
    rect(x, y, w, h, [225, 205, 175]);
    rect(x + 8, y + 26, 26, h - 26, [120, 120, 120]);
    rect(x + 42, y + 14, 26, h - 14, [100, 100, 100]);
    rect(x + 76, y + 30, 26, h - 30, [130, 130, 130]);
    disc(x + 22, y + 18, 8, [160, 160, 160]);
    disc(x + 56, y + 8, 9, [160, 160, 160]);
    disc(x + 90, y + 20, 7, [160, 160, 160]);
    tri(x + 100, y + h - 20, x + 112, y + h - 34, x + 124, y + h - 20, [230, 120, 30]);
  } else if (n === 10) { // refinery towers and flame
    rect(x, y, w, h, [235, 200, 150]);
    rect(x + 12, y + 18, 16, h - 18, [110, 110, 110]);
    rect(x + 34, y + 8, 16, h - 8, [90, 90, 90]);
    rect(x + 56, y + 24, 30, h - 24, [130, 130, 130]);
    tri(x + 60, y + 6, x + 70, y + 22, x + 80, y + 6, [240, 140, 30]);
    tri(x + 66, y + 12, x + 71, y + 22, x + 76, y + 12, GOLD2);
    disc(x + 100, y + 14, 8, [170, 170, 170]);
    disc(x + 108, y + 6, 6, [170, 170, 170]);
  } else if (n === 11) { // courthouse and gavel (h=40)
    rect(x, y, w, h, CREAM2);
    tri(x + 26, y + 6, cx, y + 16, x + w - 26, y + 6, NAVY);
    rect(x + 30, y + 16, 10, h - 22, NAVY);
    rect(cx - 5, y + 16, 10, h - 22, NAVY);
    rect(x + w - 40, y + 16, 10, h - 22, NAVY);
    rect(x + 12, y + h - 6, w - 24, 4, GREY);
    rect(x + w - 38, y + h - 16, 22, 6, [120, 82, 50]);
    line(x + w - 27, y + h - 16, x + w - 16, y + h - 26, [120, 82, 50]);
  } else if (n === 12) { // plane and flag (h=40)
    rect(x, y, w, h, [170, 205, 230]);
    disc(x + 18, y + 10, 6, WHITE); disc(x + 96, y + 16, 8, WHITE);
    rect(cx - 44, y + 16, 88, 11, WHITE);
    tri(cx + 44, y + 16, cx + 58, y + 21, cx + 44, y + 27, WHITE);
    tri(cx - 10, y + 27, cx + 6, y + 27, cx - 2, y + 38, [200, 200, 200]);
    tri(cx - 34, y + 16, cx - 20, y + 16, cx - 28, y + 6, [200, 200, 200]);
    rect(x + 8, y + h - 16, 28, 14, [0, 106, 78]);
    disc(x + 22, y + h - 9, 5, RED2);
  } else if (n === 13) { // monitor and warning (h=40)
    rect(x, y, w, h, [210, 215, 225]);
    rect(cx - 30, y + 4, 60, 26, [30, 40, 60]);
    tri(cx - 11, y + 10, cx + 11, y + 10, cx, y + 26, GOLD2);
    rect(cx - 2, y + 13, 4, 8, BLACK);
    rect(cx - 2, y + 23, 4, 3, BLACK);
    rect(cx - 6, y + 30, 12, 6, [60, 60, 60]);
    rect(cx - 18, y + 36, 36, 3, [60, 60, 60]);
  }
}
// Number badge: white square, navy number.
function badge(x, y, n) {
  const s = String(n);
  const w = s.length === 1 ? 20 : 30;
  rect(x, y, w, 20, WHITE); box(x, y, w, 20, INK);
  drawText(x + Math.floor((w - textW(s, 2)) / 2), y + 3, s, 2, INK);
}
// Confidence tag: white chip, red border and text.
function tag(x, y, t) {
  const w = textW(t, 2) + 10;
  rect(x, y, w, 18, WHITE); box(x, y, w, 18, RED);
  drawText(x + 5, y + 2, t, 2, RED);
  return w;
}

// ---- story-locator map (300x70 sea, land polygons, numbered pins) ----
const MAP_CONTINENTS = [
  [[12, 12], [42, 8], [58, 14], [54, 26], [42, 24], [34, 34], [22, 32], [12, 24]],
  [[48, 42], [62, 40], [68, 50], [62, 66], [52, 58]],
  [[122, 10], [136, 7], [140, 15], [130, 19]],
  [[122, 26], [144, 24], [152, 34], [146, 52], [134, 50], [124, 36]],
  [[146, 8], [220, 5], [244, 15], [230, 30], [202, 36], [174, 30], [156, 22]],
  [[226, 52], [246, 50], [248, 60], [232, 64]],
];
const MAP_PINS = [
  [1, 132, 12], [2, 176, 30], [3, 250, 56], [4, 224, 24], [5, 220, 17],
  [6, 232, 19], [7, 116, 8], [8, 140, 3], [9, 172, 32], [10, 176, 38],
  [11, 142, 46], [12, 202, 30], [13, 124, 16],
];
function drawMap(x, y) {
  rect(x, y, 300, 70, TEAL);
  for (const c of MAP_CONTINENTS) polyAt(x, y, c, LAND);
  for (const [n, px0, py0] of MAP_PINS) {
    const s = String(n);
    rect(x + px0, y + py0, 13, 11, RED);
    drawText(x + px0 + Math.floor((13 - textW(s, 1)) / 2), y + py0 + 2, s, 1, WHITE);
  }
}

// ---- layout ----
const MX = 16; // left margin
function drawTopStrip() {
  rect(0, 0, W, 18, NAVY);
  drawText(16, 2, 'THE WORLD IN ONE DAY', 2, WHITE);
  const r = '40 STORIES · 10 REGIONS · EVERY ONE DATED 27 NOV 2026';
  drawText(W - 16 - textW(r, 2), 2, r, 2, GOLD2);
}
function drawMasthead() {
  const s = 'FRIDAY 27 NOVEMBER 2026';
  drawTextC(0, 24, W, s, 5, INK, { bold: true });
  hline(16, 64, 992, RULE);
}
function drawTeasers() {
  const s = 'EU summit ends in disarray · Iran denies drone strike · NZ one seat short';
  drawTextC(0, 70, W, s, 2, RED);
}
function drawNumbers() {
  const y = 86, h = 46;
  rect(0, y, W, h, NAVY);
  const cw = 992 / 6;
  for (let i = 0; i < NUMBERS.length; i++) {
    const cx = 16 + i * cw;
    if (i > 0) vline(Math.round(cx), y + 6, h - 12, NAVY2);
    drawTextC(Math.round(cx), y + 2, Math.round(cw), NUMBERS[i].v, 4, GOLD2, { bold: true });
    drawTextC(Math.round(cx), y + 32, Math.round(cw), NUMBERS[i].l, 2, WHITE);
  }
}
function drawRegions() {
  const y = 136, rh = 15, sw = 992 / 5;
  for (let r = 0; r < 2; r++) {
    for (let k = 0; k < 5; k++) {
      const [name, cnt, col] = REGIONS[r * 5 + k];
      const x0 = 16 + Math.round(k * sw);
      const x1 = k === 4 ? 16 + 992 : 16 + Math.round((k + 1) * sw);
      const x = x0 + 2, w = x1 - x0 - 4;
      rect(x, y + r * rh, w, rh, col);
      drawTextC(x, y + r * rh + 1, w, name + ' ' + cnt, 2, WHITE);
    }
  }
}
function drawBig(s, x, y) {
  const w = 325;
  scene(s.n, x, y, w, 76);
  badge(x + 4, y + 4, s.n);
  const tw = tag(x + w - 4 - (textW(s.tag, 2) + 10), y + 4, s.tag);
  void tw;
  drawText(x, y + 82, s.place, 2, RED);
  drawText(x, y + 98, s.head[0], 3, INK, { bold: true });
  drawText(x, y + 121, s.head[1], 3, INK, { bold: true });
  const body = wrap(s.body, w, 2);
  body.forEach((ln, i) => drawText(x, y + 146 + i * 16, ln, 2, BLACK));
}
function drawMed(s, x, y) {
  const w = 196;
  rect(x, y, w, 132, CREAM2);
  scene(s.n, x, y, w, 48);
  box(x, y, w, 132, RULE);
  badge(x + 4, y + 4, s.n);
  drawText(x, y + 52, s.place, 2, RED);
  const tw = textW(s.tag, 2) + 10;
  tag(x + w - tw, y + 51, s.tag);
  drawText(x, y + 68, s.head[0], 2, INK, { bold: true, adv: 11 });
  drawText(x, y + 84, s.head[1], 2, INK, { bold: true, adv: 11 });
  const bodyAdv = s.n === 10 ? 10 : 11;
  drawText(x, y + 100, s.body[0], 2, BLACK, { adv: bodyAdv });
  drawText(x, y + 115, s.body[1], 2, BLACK, { adv: bodyAdv });
}
function drawBriefs() {
  drawText(16, 645, 'ALSO ON FRIDAY 27 NOVEMBER', 2, INK, { bold: true });
  const r = '27 MORE DISPATCHES';
  drawText(W - 16 - textW(r, 2, { bold: true }), 645, r, 2, RED, { bold: true });
  hline(16, 661, 992, INK);
  for (let i = 0; i < BRIEFS.length; i++) {
    const n = 14 + i;
    const col = i < 14 ? 0 : 1;
    const row = col === 0 ? i : i - 14;
    const x = col === 0 ? 24 : 528;
    const y = 667 + row * 15;
    const num = String(n) + ' ';
    const adv = col === 0 ? 11 : 10;
    drawText(x, y, num, 2, RED, { adv });
    drawText(x + textW(num, 2, { adv }), y, BRIEFS[i], 2, BLACK, { adv });
  }
}
function drawBottom() {
  const y = 884;
  drawText(16, y, 'WHERE IT HAPPENED', 2, INK, { bold: true });
  drawMap(16, y + 18);
  drawText(340, y, 'THE DAY IN UTC', 2, INK, { bold: true });
  TIMELINE.slice(0, 5).forEach(([t, txt], i) => {
    const yy = y + 18 + i * 14;
    drawText(340, yy, t, 2, RED);
    drawText(340 + textW(t + ' ', 2), yy, txt, 2, BLACK);
  });
  drawText(660, y, 'HOW SURE', 2, INK, { bold: true });
  const legend = [
    'OFFICIAL — on the record',
    'CONFIRMED — 2+ wires',
    'REPORTED — named outlet',
    "CLAIM — one side's account",
    'Pictures drawn in code',
  ];
  legend.forEach((ln, i) => drawText(660, y + 18 + i * 14, ln, 2, BLACK));
}
function drawDateCheck() {
  drawText(16, 978, 'DATE CHECK — 26 NOV: Kim Jong Un tour · FIFA cyberattack · Argentina vote', 2, RED, { bold: true });
  drawText(16, 992, 'LEFT OUT — 25 NOV: Cairo tanker crash · Hormuz mine claims · Shenzhou-24 docks', 2, INK);
}
function drawFooter() {
  drawTextC(0, 1008, W, 'AP · REUTERS · AFP · EURONEWS · FOX · CBS · AL JAZEERA · ARAB NEWS', 2, GREY);
}

function drawPage() {
  fill(PAPER);
  drawTopStrip();
  drawMasthead();
  drawTeasers();
  drawNumbers();
  drawRegions();
  const bigY = 172;
  drawBig(BIG[0], 16, bigY);
  drawBig(BIG[1], 349, bigY);
  drawBig(BIG[2], 682, bigY);
  const medY1 = 361, medY2 = 501;
  for (let i = 0; i < 5; i++) drawMed(MED[i], 16 + i * 202, medY1);
  for (let i = 0; i < 5; i++) drawMed(MED[5 + i], 16 + i * 202, medY2);
  drawBriefs();
  drawBottom();
  drawDateCheck();
  drawFooter();
}

// Font test: render every glyph in a grid to check the font by eye.
function drawFontTest() {
  fill(PAPER);
  const chars = Object.keys(FONT);
  let x = 8, y = 8;
  for (const ch of chars) {
    drawText(x, y, ch === ' ' ? '·' : ch, 3, INK);
    x += 30;
    if (x > W - 30) { x = 8; y += 30; }
  }
  drawText(8, H - 30, 'FONT TEST ' + chars.length + ' GLYPHS', 2, RED);
}

function main() {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || 'out';
  mkdirSync(outDir, { recursive: true });
  if (process.argv.includes('--font-test')) {
    drawFontTest();
    writeFileSync(outDir + '/font-test.png', pngBytes());
    return;
  }
  drawPage();
  writeFileSync(outDir + '/entry.png', pngBytes());
}
main();
