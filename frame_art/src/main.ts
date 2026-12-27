/**
 * One refresh, run by the add-on's service every few minutes:
 * read the house from Home Assistant, draw the picture, write it to disk.
 *
 *   node render.mjs --out /data/latest.png --found /data/found.json [--sample]
 *
 * --sample draws from made-up data, with no Home Assistant (for previews).
 */
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import { cameraSnapshot, frameGlance, pickCamera, supervisorApi } from "./frame-feed";
import { DEFAULT_TIME_ZONE, found, toGlanceData } from "./glance";
import { networkToday } from "./network";
import { renderSvg, type GlanceData } from "./render";
import { todaysGames } from "./sports";
import { SAMPLE } from "./sample";

const here = dirname(fileURLToPath(import.meta.url));
const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};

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
  let net;
  try {
    net = await networkToday(ha, now, tz);
  } catch {
    net = undefined;
  }
  const games = process.env.FRAME_SPORTS === "false" ? [] : await todaysGames(now, tz);
  const data = toGlanceData(glance, net, now, tz, games);
  let camera: string | null = null;
  try {
    const ids = (await ha("/api/template", { template: "{{ states.camera | map(attribute='entity_id') | list | tojson }}" })) as unknown;
    const list = Array.isArray(ids) ? ids.filter((x): x is string => typeof x === "string") : typeof ids === "string" ? (JSON.parse(ids) as string[]) : [];
    camera = pickCamera(process.env.FRAME_CAMERA ?? "", list);
  } catch {
    camera = null;
  }
  if (camera) {
    const dataUri = await cameraSnapshot(token, camera, fetch, process.env.FRAME_HA_API ?? "http://supervisor/core/api");
    if (dataUri) {
      const clock = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(new Date(now));
      data.doorbell = { dataUri, caption: `Front door, ${clock.toLowerCase().replace(" ", "\u2009")}` };
    }
  }
  return { data, found: { ...found(glance, now), timeZone: tz, network: Boolean(net), games: games.map((g) => g.title), camera, doorbell: Boolean(data.doorbell) } };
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
  console.log(JSON.stringify({ ok: true, bytes: png.length, renderMs: Date.now() - t0, doorbell: Boolean(data.doorbell) }));
}

main().catch((err) => {
  console.log(JSON.stringify({ ok: false, error: err instanceof Error ? err.message.slice(0, 300) : "unknown error" }));
  process.exit(1);
});
