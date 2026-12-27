/**
 * One refresh, run by the add-on's service every few minutes:
 * read the house from Home Assistant, draw the picture, write it to disk.
 *
 *   node render.mjs --out /data/latest.png --found /data/found.json [--sample]
 *
 * --sample draws from made-up data, with no Home Assistant (for previews).
 */
import { existsSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import { cameraSnapshot, frameGlance, pickCamera, supervisorApi } from "./frame-feed";
import { DEFAULT_TIME_ZONE, found, localDay, toGlanceData, type TodayItem } from "./glance";
import { renderSvg, type GlanceData } from "./render";
import { todaysGames } from "./sports";
import { SAMPLE } from "./sample";

const here = dirname(fileURLToPath(import.meta.url));
const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};

/** A JPEG or PNG on disk as a data URI, if it's there (and, with maxAgeMs, recent enough). */
function imageFile(path: string | undefined, maxAgeMs?: number, now = Date.now()): string | null {
  if (!path || !existsSync(path)) return null;
  try {
    if (maxAgeMs !== undefined && now - statSync(path).mtimeMs > maxAgeMs) return null;
    const bytes = readFileSync(path);
    if (bytes.length < 100 || bytes.length > 12_000_000) return null;
    const type = bytes[0] === 0xff && bytes[1] === 0xd8 ? "image/jpeg" : bytes[0] === 0x89 && bytes[1] === 0x50 ? "image/png" : null;
    return type ? `data:${type};base64,${bytes.toString("base64")}` : null;
  } catch {
    return null;
  }
}

/** Days until each date, in the household's time zone; past ones dropped, nearest first. */
export function countdowns(raw: string | undefined, now: number, tz: string): { name: string; days: number }[] {
  let list: unknown;
  try {
    list = JSON.parse(raw ?? "[]");
  } catch {
    return [];
  }
  const today = localDay(now, tz);
  const dayNum = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000;
  return (Array.isArray(list) ? list : [])
    .map((c) => (c ?? {}) as Record<string, unknown>)
    .filter((c) => typeof c.name === "string" && typeof c.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(c.date))
    .map((c) => ({ name: String(c.name).slice(0, 40), days: Math.round(dayNum(String(c.date)) - dayNum(today)) }))
    .filter((c) => c.days >= 0)
    .sort((a, b) => a.days - b.days);
}

/** The front door's last ring and motion, and Mail and Packages' counts, in one read. */
export const EXTRAS_TEMPLATE = `{%- set ns = namespace(door=[]) -%}
{%- for s in states.event | selectattr('entity_id', 'search', 'door|bell') -%}
{%- set ns.door = ns.door + [{'id': s.entity_id, 'state': s.state, 'type': s.attributes.get('event_type')}] -%}
{%- endfor -%}
{{ {'door': ns.door,
    'coming': states('sensor.mail_packages_in_transit'),
    'delivered': states('sensor.mail_packages_delivered')} | tojson }}`;

interface Extras {
  door: TodayItem[];
  packages?: { coming?: number; delivered?: number };
}

export function cleanExtras(raw: unknown, now: number, tz: string): Extras {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const today = localDay(now, tz);
  const latest: Record<"ring" | "motion", number> = { ring: 0, motion: 0 };
  for (const e of Array.isArray(o.door) ? o.door : []) {
    const r = (e ?? {}) as Record<string, unknown>;
    const id = String(r.id ?? "");
    const t = Date.parse(String(r.state ?? ""));
    if (!Number.isFinite(t) || t > now || localDay(t, tz) !== today) continue;
    const kind = /ding|ring|press/.test(id) || r.type === "ding" ? "ring" : /motion/.test(id) || r.type === "motion" ? "motion" : null;
    if (kind && t > latest[kind]) latest[kind] = t;
  }
  const clock = (t: number) => new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(new Date(t)).replace(":00", "");
  const door: TodayItem[] = [];
  if (latest.ring) door.push({ when: clock(latest.ring), title: "Doorbell rang", sort: `1${new Date(latest.ring).toISOString()}` });
  if (latest.motion) door.push({ when: clock(latest.motion), title: "Motion at the front door", sort: `1${new Date(latest.motion).toISOString()}` });
  const n = (v: unknown) => {
    const x = Number(v);
    return Number.isFinite(x) && x >= 0 ? Math.round(x) : undefined;
  };
  const coming = n(o.coming);
  const delivered = n(o.delivered);
  return { door, packages: coming !== undefined || delivered !== undefined ? { coming, delivered } : undefined };
}

async function readHouse(now: number): Promise<{ data: GlanceData; found: unknown }> {
  const token = process.env.SUPERVISOR_TOKEN;
  if (!token) throw new Error("No Supervisor token: is homeassistant_api on in the add-on's config?");
  const ha = supervisorApi(token, fetch, process.env.FRAME_HA_API ?? "http://supervisor/core/api");
  let tz = DEFAULT_TIME_ZONE;
  try {
    const cfg = (await ha("/api/config")) as { time_zone?: string };
    if (cfg.time_zone) tz = cfg.time_zone;
  } catch {
    /* keep the default */
  }
  const glance = await frameGlance(ha, new Date(now));
  const games = process.env.FRAME_SPORTS === "false" ? [] : await todaysGames(now, tz);
  let extras: Extras = { door: [], packages: undefined };
  try {
    extras = cleanExtras(await ha("/api/template", { template: EXTRAS_TEMPLATE }), now, tz);
  } catch {
    /* no front door line, no packages */
  }
  const lockSensors = (process.env.FRAME_LOCK_SENSORS ?? "").split(",").map((x) => x.trim()).filter((x) => /^binary_sensor\.[a-z0-9_]+$/.test(x));
  const data = toGlanceData(glance, undefined, now, tz, [...games, ...extras.door], lockSensors);
  if (extras.packages) data.packages = extras.packages;
  data.countdowns = countdowns(process.env.FRAME_COUNTDOWNS, now, tz);
  const art = imageFile(process.env.FRAME_LEFT_ART);
  if (art) data.leftArt = art;
  let camera: string | null = null;
  try {
    const ids = (await ha("/api/template", { template: "{{ states.camera | map(attribute='entity_id') | list | tojson }}" })) as unknown;
    const list = Array.isArray(ids) ? ids.filter((x): x is string => typeof x === "string") : typeof ids === "string" ? (JSON.parse(ids) as string[]) : [];
    camera = pickCamera(process.env.FRAME_CAMERA ?? "", list);
  } catch {
    camera = null;
  }
  const grabbed = imageFile(process.env.FRAME_DOORBELL_FILE, 30 * 60_000, now);
  if (grabbed) {
    const at = statSync(process.env.FRAME_DOORBELL_FILE!).mtimeMs;
    const clock = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(new Date(at));
    data.doorbell = { dataUri: grabbed, caption: `Front door, ${clock.toLowerCase().replace(" ", "\u2009")}` };
  } else if (camera) {
    const dataUri = await cameraSnapshot(token, camera, fetch, process.env.FRAME_HA_API ?? "http://supervisor/core/api");
    if (dataUri) {
      const clock = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(new Date(now));
      data.doorbell = { dataUri, caption: `Front door, ${clock.toLowerCase().replace(" ", "\u2009")}` };
    }
  }
  return { data, found: { ...found(glance, now), timeZone: tz, games: games.map((g) => g.title), camera, doorbell: Boolean(data.doorbell), frontDoor: extras.door.map((d) => `${d.when} ${d.title}`), packages: data.packages ?? null, leftArt: Boolean(data.leftArt) } };
}

async function main() {
  const out = arg("--out") ?? "/data/latest.png";
  const foundPath = arg("--found");
  const now = Date.now();
  const { data, found: f } = process.argv.includes("--sample") ? { data: { ...SAMPLE, now: new Date(now).toISOString() }, found: null } : await readHouse(now);
  const svg = renderSvg(data);
  await initWasm(readFileSync(join(here, "index_bg.wasm")));
  const fonts = ["InstrumentSerif-Regular", "InstrumentSerif-Italic", "IBMPlexSans-Light", "IBMPlexSans-Medium"].map((n) => new Uint8Array(readFileSync(join(here, "fonts", `${n}.ttf`))));
  const t0 = Date.now();
  const r = new Resvg(svg, { font: { fontBuffers: fonts, loadSystemFonts: false, defaultFontFamily: "IBM Plex Sans" } });
  const png = r.render().asPng();
  r.free();
  writeFileSync(out + ".tmp", png);
  renameSync(out + ".tmp", out);
  if (foundPath && f) {
    writeFileSync(foundPath + ".tmp", JSON.stringify(f, null, 2));
    renameSync(foundPath + ".tmp", foundPath);
  }
  console.log(JSON.stringify({ ok: true, bytes: png.length, renderMs: Date.now() - t0, doorbell: Boolean(data.doorbell), leftArt: Boolean(data.leftArt), today: data.events.length, packages: Boolean(data.packages) }));
}

main().catch((err) => {
  console.log(JSON.stringify({ ok: false, error: err instanceof Error ? err.message.slice(0, 300) : "unknown error" }));
  process.exit(1);
});
