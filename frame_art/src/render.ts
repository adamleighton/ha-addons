/**
 * Draws the "home at a glance" artwork for the Frame TV as one SVG, 3840x2160.
 *
 * The left two thirds are a small landscape painting of right now: the sky's
 * colours follow the sun's height, the sun or moon sits where it really is,
 * and clouds, rain, snow or fog follow the weather. The right third reads like
 * a gallery wall label: the date, the weather, today's calendar, the house and
 * the network.
 *
 * Pure function: same data in, same picture out. No network, no clock.
 */

export const WIDTH = 3840;
export const HEIGHT = 2160;

export type Condition =
  | "clear"
  | "partlycloudy"
  | "cloudy"
  | "rainy"
  | "pouring"
  | "snowy"
  | "fog"
  | "lightning"
  | "windy";

export interface GlanceEvent {
  /** "All day" or a clock time already formatted for the household, e.g. "4:30 PM". */
  when: string;
  title: string;
}

export interface GlanceTile {
  label: string;
  value: string;
  /** Something worth noticing (a door unlocked, the garage open). Drawn in the accent colour. */
  alert?: boolean;
}

export interface GlanceData {
  /** When the data was read, ISO 8601. */
  now: string;
  /** IANA zone the household lives in. */
  timeZone: string;
  sun?: { elevation: number; azimuth: number };
  weather?: {
    temperature: number;
    condition: Condition;
    /** Words for the condition, e.g. "Mostly cloudy". */
    summary: string;
    high?: number;
    low?: number;
    /** One short line about what's coming, e.g. "Rain likely after 4 PM". */
    outlook?: string;
  };
  events: GlanceEvent[];
  house: GlanceTile[];
  network?: { todayBytes: number; hourly: number[] };
  /** A snapshot from the front door camera, set into the painting like a small print. */
  doorbell?: { dataUri: string; caption: string };
  /** The artwork chosen on the TV, shown on the left in place of the painting. */
  leftArt?: string;
  /** Today's deliveries, when a package integration reports them. */
  packages?: { coming?: number; delivered?: number };
}

interface Palette {
  paper: string;
  ink: string;
  muted: string;
  rule: string;
  accent: string;
  sky: [string, string, string];
  hills: [string, string, string];
  sun: string;
  glow: string;
  cloud: string;
  weatherInk: string;
}

const M = 180;
const ART = { x: M, y: M, w: 2040, h: HEIGHT - 2 * M };
const COL = { x: 2400, w: WIDTH - M - 2400 };

const SERIF = "Instrument Serif";
const SANS = "IBM Plex Sans";

/* ----------------------------------------------------------------- helpers */

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Cuts text that would run past a width, by an average glyph width. */
export function fit(s: string, px: number, maxWidth: number, em = 0.46): string {
  const max = Math.max(1, Math.floor(maxWidth / (px * em)));
  const clean = s.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : clean.slice(0, max - 1).trimEnd() + "…";
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift: number) => Math.round(((pa >> shift) & 255) * (1 - t) + ((pb >> shift) & 255) * t);
  return "#" + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1);
}

export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "—";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  while (n >= 1000 && i < units.length - 1) {
    n /= 1000;
    i++;
  }
  return `${n >= 100 || i === 0 ? Math.round(n) : n.toFixed(1)} ${units[i]}`;
}

/** Moon phase 0..1 (0 new, 0.5 full) from a date. Good to a few hours. */
export function moonPhase(date: Date): number {
  const synodic = 29.530588853;
  const knownNew = Date.UTC(2000, 0, 6, 18, 14);
  const days = (date.getTime() - knownNew) / 86400000;
  return (((days % synodic) + synodic) % synodic) / synodic;
}

/* ----------------------------------------------------------------- palette */

type Light = "night" | "twilight" | "golden" | "day";

export function lightOf(elevation: number | undefined): Light {
  if (elevation === undefined) return "day";
  if (elevation < -6) return "night";
  if (elevation < 0) return "twilight";
  if (elevation < 10) return "golden";
  return "day";
}

function palette(light: Light, condition: Condition): Palette {
  const dark = light === "night";
  const base: Palette = dark
    ? {
        paper: "#14161b",
        ink: "#ece6da",
        muted: "#8f8a80",
        rule: "#2c2f36",
        accent: "#e3925f",
        sky: ["#0d1424", "#1b2740", "#33405a"],
        hills: ["#2a3346", "#1c2333", "#11151f"],
        sun: "#f2ead8",
        glow: "#9fb3d9",
        cloud: "#4a5570",
        weatherInk: "#ece6da",
      }
    : {
        paper: "#f2ede5",
        ink: "#23211e",
        muted: "#7b756b",
        rule: "#d8cfc2",
        accent: "#b4552d",
        sky: ["#8fb3cf", "#c4d6e0", "#efe3cf"],
        hills: ["#9fae9c", "#6f8270", "#3f4f43"],
        sun: "#fff6e3",
        glow: "#ffe2b0",
        cloud: "#ffffff",
        weatherInk: "#23211e",
      };

  if (light === "twilight") {
    base.sky = ["#2c3757", "#8a6f8e", "#e7a77f"];
    base.hills = ["#6c5f74", "#463f55", "#272535"];
    base.glow = "#f6b58a";
    base.cloud = "#c9a3a8";
  } else if (light === "golden") {
    base.sky = ["#7d9fc0", "#e6c39d", "#f4d6a8"];
    base.hills = ["#b49d82", "#7d7160", "#4a4337"];
    base.glow = "#ffd18a";
  }

  const overcast = ["cloudy", "rainy", "pouring", "snowy", "fog", "lightning"].includes(condition);
  if (overcast) {
    const grey = dark ? "#262a33" : "#c8c9c6";
    base.sky = base.sky.map((c, i) => mix(c, grey, i === 2 ? 0.55 : 0.7)) as [string, string, string];
    base.hills = base.hills.map((c) => mix(c, dark ? "#1a1d24" : "#8c918b", 0.35)) as [string, string, string];
    base.cloud = dark ? "#3b4150" : "#e9e9e6";
  }
  if (condition === "snowy") {
    base.hills = dark ? ["#4a5060", "#3a3f4d", "#2a2e39"] : ["#e7e9ea", "#d3d8da", "#b9c0c3"];
  }
  return base;
}

/* ----------------------------------------------------------------- painting */

function ridge(rand: () => number, y0: number, amp: number, w: number, h: number): string {
  const phases = [rand() * 6.28, rand() * 6.28, rand() * 6.28];
  const freqs = [1.1 + rand() * 0.6, 2.7 + rand() * 1.2, 6 + rand() * 3];
  const weights = [1, 0.38, 0.12];
  const steps = 48;
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    let y = 0;
    for (let k = 0; k < 3; k++) y += weights[k]! * Math.sin(t * freqs[k]! * Math.PI + phases[k]!);
    pts.push([t * w, y0 - y * amp]);
  }
  // Smooth with quadratic curves through midpoints.
  const at = (i: number): [number, number] => pts[i]!;
  let d = `M0 ${h} L${at(0)[0].toFixed(1)} ${at(0)[1].toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (at(i)[0] + at(i + 1)[0]) / 2;
    const my = (at(i)[1] + at(i + 1)[1]) / 2;
    d += ` Q${at(i)[0].toFixed(1)} ${at(i)[1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const last = at(pts.length - 1);
  d += ` L${last[0].toFixed(1)} ${last[1].toFixed(1)} L${w} ${h} Z`;
  return d;
}

function painting(data: GlanceData, p: Palette, light: Light, condition: Condition, rand: () => number): string {
  const { w, h } = ART;
  const horizon = h * 0.64;
  const out: string[] = [];

  out.push(`<defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${p.sky[0]}"/>
      <stop offset="0.55" stop-color="${p.sky[1]}"/>
      <stop offset="1" stop-color="${p.sky[2]}"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="${p.glow}" stop-opacity="0.55"/>
      <stop offset="0.4" stop-color="${p.glow}" stop-opacity="0.18"/>
      <stop offset="1" stop-color="${p.glow}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="haze" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${p.sky[2]}" stop-opacity="0"/>
      <stop offset="0.55" stop-color="${p.sky[2]}" stop-opacity="0.5"/>
      <stop offset="1" stop-color="${p.sky[2]}" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="cloud" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="${p.cloud}" stop-opacity="1"/>
      <stop offset="0.45" stop-color="${p.cloud}" stop-opacity="0.75"/>
      <stop offset="1" stop-color="${p.cloud}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="fogband" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${p.cloud}" stop-opacity="0"/>
      <stop offset="0.5" stop-color="${p.cloud}" stop-opacity="0.45"/>
      <stop offset="1" stop-color="${p.cloud}" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="frame"><rect width="${w}" height="${h}"/></clipPath>
  </defs>`);

  out.push(`<g clip-path="url(#frame)">`);
  out.push(`<rect width="${w}" height="${h}" fill="url(#sky)"/>`);

  // Stars on clear nights.
  if (light === "night" && (condition === "clear" || condition === "partlycloudy" || condition === "windy")) {
    for (let i = 0; i < 140; i++) {
      const x = rand() * w;
      const y = rand() * horizon * 0.9;
      const r = 1.6 + rand() * 2.6;
      out.push(`<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" fill="#f4efe2" opacity="${(0.25 + rand() * 0.6).toFixed(2)}"/>`);
    }
  }

  // Sun or moon where it really is: east on the left, west on the right.
  const el = data.sun?.elevation ?? 35;
  const az = data.sun?.azimuth ?? 180;
  const overcast = ["cloudy", "rainy", "pouring", "snowy", "fog", "lightning"].includes(condition);
  if (el > -2) {
    const x = w * (0.08 + 0.84 * Math.min(1, Math.max(0, (az - 90) / 180)));
    const y = horizon - (horizon - h * 0.1) * Math.min(1, Math.max(0, el) / 60) + 20;
    const glowR = overcast ? 520 : 680;
    out.push(`<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${glowR}" fill="url(#glow)" opacity="${overcast ? 0.55 : 1}"/>`);
    out.push(`<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="104" fill="${p.sun}" opacity="${overcast ? 0.35 : 0.96}"/>`);
  } else if (el >= -6) {
    // Just after sunset or before sunrise: a warm glow where the sun is, no disc.
    const x = w * (0.08 + 0.84 * Math.min(1, Math.max(0, (az - 90) / 180)));
    out.push(`<ellipse cx="${x.toFixed(0)}" cy="${horizon.toFixed(0)}" rx="900" ry="420" fill="url(#glow)" opacity="0.9"/>`);
  } else {
    // Moon, shaped by its phase, high in the sky on the side the night is heading.
    const phase = moonPhase(new Date(data.now));
    const x = w * 0.72;
    const y = h * 0.2;
    const r = 92;
    const lit = Math.cos(phase * 2 * Math.PI); // 1 new .. -1 full
    const waxing = phase < 0.5;
    const rx = Math.abs(lit) * r;
    const sweepOuter = waxing ? 1 : 0;
    const sweepInner = lit > 0 === waxing ? 0 : 1;
    out.push(`<circle cx="${x}" cy="${y}" r="520" fill="url(#glow)" opacity="${overcast ? 0.25 : 0.5}"/>`);
    out.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${p.sun}" opacity="0.08"/>`);
    out.push(
      `<path d="M${x} ${y - r} A${r} ${r} 0 0 ${sweepOuter} ${x} ${y + r} A${rx.toFixed(1)} ${r} 0 0 ${sweepInner} ${x} ${y - r} Z" fill="${p.sun}" opacity="${overcast ? 0.4 : 0.92}"/>`,
    );
  }

  // Clouds: soft blurred banks; more and heavier when it's overcast.
  const cloudCount = { clear: 0, partlycloudy: 4, windy: 5, cloudy: 9, rainy: 10, pouring: 12, snowy: 10, fog: 6, lightning: 11 }[condition];
  for (let i = 0; i < cloudCount; i++) {
    const cx = rand() * w;
    const cy = h * (0.08 + rand() * 0.42);
    const rx = 380 + rand() * 520;
    const ry = 110 + rand() * 120;
    const op = overcast ? 0.35 + rand() * 0.3 : 0.45 + rand() * 0.35;
    out.push(`<ellipse cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" rx="${rx.toFixed(0)}" ry="${ry.toFixed(0)}" fill="url(#cloud)" opacity="${op.toFixed(2)}"/>`);
  }

  // Hills: three ridges, paler with distance.
  const ridges = [
    ridge(rand, horizon - 40, 70, w, h),
    ridge(rand, horizon + 110, 95, w, h),
    ridge(rand, horizon + 300, 120, w, h),
  ];
  out.push(`<path d="${ridges[0]}" fill="${p.hills[0]}"/>`);
  out.push(`<rect y="${horizon - 220}" width="${w}" height="${360}" fill="url(#haze)"/>`);
  out.push(`<path d="${ridges[1]}" fill="${p.hills[1]}"/>`);
  out.push(`<path d="${ridges[2]}" fill="${p.hills[2]}"/>`);

  // Rain, snow, fog over everything.
  if (condition === "rainy" || condition === "pouring" || condition === "lightning") {
    const n = condition === "pouring" ? 420 : 240;
    const lines: string[] = [];
    for (let i = 0; i < n; i++) {
      const x = rand() * (w + 200) - 100;
      const y = rand() * h;
      const len = 70 + rand() * 90;
      lines.push(`M${x.toFixed(0)} ${y.toFixed(0)}l${(-len * 0.22).toFixed(0)} ${len.toFixed(0)}`);
    }
    out.push(`<path d="${lines.join("")}" stroke="${light === "night" ? "#9aa6bf" : "#ffffff"}" stroke-width="2.4" stroke-linecap="round" opacity="0.4"/>`);
  } else if (condition === "snowy") {
    for (let i = 0; i < 380; i++) {
      out.push(`<circle cx="${(rand() * w).toFixed(0)}" cy="${(rand() * h).toFixed(0)}" r="${(2.5 + rand() * 5).toFixed(1)}" fill="#ffffff" opacity="${(0.45 + rand() * 0.45).toFixed(2)}"/>`);
    }
  } else if (condition === "fog") {
    for (let i = 0; i < 5; i++) {
      out.push(`<rect x="0" y="${(horizon - 320 + i * 170).toFixed(0)}" width="${w}" height="260" fill="url(#fogband)"/>`);
    }
  }

  out.push(`</g>`);
  return out.join("\n");
}

/* ----------------------------------------------------------------- label */

function sparkline(values: number[], x: number, y: number, w: number, h: number, p: Palette, hourNow: number): string {
  if (values.length < 2) return "";
  const max = Math.max(...values, 1);
  const step = w / (values.length - 1);
  const pts = values.map((v, i) => [x + i * step, y + h - (v / max) * h] as const);
  let line = `M${pts[0]![0].toFixed(1)} ${pts[0]![1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const [px, py] = pts[i - 1]!;
    const [cx, cy] = pts[i]!;
    const mx = (px + cx) / 2;
    line += ` C${mx.toFixed(1)} ${py.toFixed(1)} ${mx.toFixed(1)} ${cy.toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)}`;
  }
  const area = `${line} L${x + w} ${y + h} L${x} ${y + h} Z`;
  const i = Math.min(values.length - 1, Math.max(0, hourNow));
  const [dx, dy] = pts[i]!;
  return `<path d="${area}" fill="${p.ink}" opacity="0.07"/>
    <path d="${line}" fill="none" stroke="${p.ink}" stroke-width="3.5" stroke-linejoin="round" opacity="0.75"/>
    <line x1="${x}" y1="${y + h}" x2="${x + w}" y2="${y + h}" stroke="${p.rule}" stroke-width="2"/>
    <circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="9" fill="${p.accent}"/>`;
}

function caps(text: string, x: number, y: number, p: Palette, size = 40, anchor = "start", fill?: string): string {
  return `<text x="${x}" y="${y}" font-family="${SANS}" font-weight="500" font-size="${size}" letter-spacing="${(size * 0.22).toFixed(1)}" fill="${fill ?? p.muted}" text-anchor="${anchor}">${esc(text.toUpperCase())}</text>`;
}

function label(data: GlanceData, p: Palette): string {
  const now = new Date(data.now);
  const tz = data.timeZone;
  const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: tz }).format(now);
  const day = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", timeZone: tz }).format(now);
  const clock = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(now);
  const hourNow = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: tz }).format(now));
  const x = COL.x;
  const right = COL.x + COL.w;
  const out: string[] = [];
  const rule = (y: number) => `<line x1="${x}" y1="${y}" x2="${right}" y2="${y}" stroke="${p.rule}" stroke-width="2"/>`;

  // Date
  out.push(caps(weekday, x, 290, p, 44));
  out.push(`<text x="${x - 6}" y="500" font-family="${SERIF}" font-size="210" fill="${p.ink}">${esc(day)}</text>`);
  out.push(rule(600));

  // Weather
  const wx = data.weather;
  if (wx) {
    out.push(`<text x="${x - 10}" y="905" font-family="${SERIF}" font-size="320" fill="${p.ink}">${Math.round(wx.temperature)}°</text>`);
    const tx = x + 560;
    out.push(`<text x="${tx}" y="770" font-family="${SERIF}" font-style="italic" font-size="96" fill="${p.ink}">${esc(fit(wx.summary, 96, right - tx, 0.37))}</text>`);
    const hiLo = [wx.high !== undefined ? `High ${Math.round(wx.high)}°` : "", wx.low !== undefined ? `Low ${Math.round(wx.low)}°` : ""].filter(Boolean).join("   ");
    if (hiLo) out.push(`<text x="${tx}" y="850" font-family="${SANS}" font-weight="300" font-size="54" fill="${p.ink}">${esc(hiLo)}</text>`);
    if (wx.outlook) out.push(`<text x="${tx}" y="920" font-family="${SANS}" font-weight="300" font-size="48" fill="${p.muted}">${esc(fit(wx.outlook, 48, right - tx, 0.5))}</text>`);
  }
  out.push(rule(1000));

  // Today: games and the front door. Nothing at all leaves the space empty.
  const events = data.events.slice(0, 3);
  if (events.length) out.push(caps("Today", x, 1088, p, 40));
  events.forEach((e, i) => {
    const y = 1200 + i * 104;
    out.push(`<text x="${x}" y="${y}" font-family="${SANS}" font-weight="300" font-size="50" fill="${p.muted}">${esc(e.when)}</text>`);
    out.push(`<text x="${x + 300}" y="${y}" font-family="${SERIF}" font-size="80" fill="${p.ink}">${esc(fit(e.title, 80, right - x - 300, 0.37))}</text>`);
  });
  if (data.events.length > 3) {
    out.push(`<text x="${x + 300}" y="${1200 + 3 * 104 - 20}" font-family="${SANS}" font-weight="300" font-size="44" fill="${p.muted}">and ${data.events.length - 3} more</text>`);
  }
  out.push(rule(1500));

  // House: columns as wide as their words, so "Unlocked" never runs into its neighbour.
  const tiles = data.house.slice(0, 4);
  const need = tiles.map((t) => Math.max(t.value.length * 96 * 0.4, t.label.length * 38 * 0.82) + 70);
  const scale = Math.min(1, COL.w / Math.max(1, need.reduce((a, b) => a + b, 0)));
  const valuePx = Math.round(96 * Math.max(0.75, scale));
  const spare = (COL.w - need.reduce((a, b) => a + b * scale, 0)) / Math.max(1, tiles.length);
  let tx = x;
  tiles.forEach((t, i) => {
    const colW = need[i]! * scale + Math.max(0, spare);
    out.push(caps(fit(t.label, 38, colW - 20, 0.8), tx, 1586, p, 38, "start", t.alert ? p.accent : undefined));
    out.push(`<text x="${tx - 3}" y="1700" font-family="${SERIF}" font-size="${valuePx}" fill="${t.alert ? p.accent : p.ink}">${esc(fit(t.value, valuePx, colW - 30, 0.4))}</text>`);
    tx += colW;
  });
  out.push(rule(1780));

  // Packages: hidden until a package integration reports something.
  const pk = data.packages;
  if (pk && ((pk.coming ?? 0) > 0 || (pk.delivered ?? 0) > 0)) {
    out.push(caps("Packages today", x, 1866, p, 38));
    const parts = [
      (pk.coming ?? 0) > 0 ? `${pk.coming} on the way` : "",
      (pk.delivered ?? 0) > 0 ? `${pk.delivered} delivered` : "",
    ].filter(Boolean);
    out.push(`<text x="${x - 3}" y="1972" font-family="${SERIF}" font-size="96" fill="${p.ink}">${esc(fit(parts.join(", "), 96, right - x, 0.4))}</text>`);
  }
  void hourNow;
  void sparkline;

  // Wall-label caption under the painting.
  out.push(`<text x="${ART.x}" y="${HEIGHT - 62}" font-family="${SERIF}" font-style="italic" font-size="52" fill="${p.muted}">Home, ${esc(clock.toLowerCase().replace(" ", "\u2009"))}</text>`);
  return out.join("\n");
}

/** The doorbell snapshot: a small matted print in the painting's lower right corner. */
export const DOORBELL = { w: 720, h: 540, mat: 22, inset: 70 };

const DATA_URI = /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/;

/** The left side with the TV's chosen artwork: the art on top, the front door below it. */
export const LEFT_ART = { h: 1148 };

function leftArt(data: GlanceData, p: Palette): string {
  const uri = data.leftArt ?? "";
  if (!DATA_URI.test(uri)) return "";
  return `<rect x="${ART.x - 34}" y="${ART.y - 34}" width="${ART.w + 68}" height="${LEFT_ART.h + 68}" fill="none" stroke="${p.rule}" stroke-width="2"/>
  <image x="${ART.x}" y="${ART.y}" width="${ART.w}" height="${LEFT_ART.h}" preserveAspectRatio="xMidYMid meet" href="${uri}"/>`;
}

function doorbell(data: GlanceData, p: Palette): string {
  const d = data.doorbell;
  if (!d || !DATA_URI.test(d.dataUri)) return "";
  const withArt = DATA_URI.test(data.leftArt ?? "");
  const { mat, inset } = DOORBELL;
  const w = withArt ? 800 : DOORBELL.w;
  const h = withArt ? 450 : DOORBELL.h;
  const x = withArt ? ART.x + mat : ART.x + ART.w - inset - w;
  const y = withArt ? ART.y + LEFT_ART.h + 34 + 110 : ART.y + ART.h - inset - h - 70;
  return `<g>
    <rect x="${x - mat + 8}" y="${y - mat + 12}" width="${w + 2 * mat}" height="${h + 2 * mat + 70}" fill="#000" opacity="0.18"/>
    <rect x="${x - mat}" y="${y - mat}" width="${w + 2 * mat}" height="${h + 2 * mat + 70}" fill="${p.paper}"/>
    <clipPath id="bell"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>
    <image x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#bell)" href="${d.dataUri}"/>
    <text x="${x}" y="${y + h + 62}" font-family="${SERIF}" font-style="italic" font-size="44" fill="${p.muted}">${esc(fit(d.caption, 44, w, 0.37))}</text>
  </g>`;
}

/* ----------------------------------------------------------------- entry */

export function renderSvg(data: GlanceData): string {
  const light = lightOf(data.sun?.elevation);
  const condition = data.weather?.condition ?? "partlycloudy";
  const p = palette(light, condition);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: data.timeZone }).format(new Date(data.now));
  const rand = mulberry32(hash(day)); // the landscape keeps its shape all day
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <rect width="${WIDTH}" height="${HEIGHT}" fill="${p.paper}"/>
  ${DATA_URI.test(data.leftArt ?? "") ? leftArt(data, p) : `<rect x="${ART.x - 34}" y="${ART.y - 34}" width="${ART.w + 68}" height="${ART.h + 68}" fill="none" stroke="${p.rule}" stroke-width="2"/>
  <g transform="translate(${ART.x} ${ART.y})">${painting(data, p, light, condition, rand)}</g>`}
  ${doorbell(data, p)}
  ${label(data, p)}
</svg>`;
}
