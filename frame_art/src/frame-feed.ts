/**
 * Read-only "home at a glance" data from Home Assistant, for the Frame art add-on.
 * (Started as the home dashboard's FrameFeed; same calls, same cleaning.)
 *
 * Reached only through the FrameFeed entrypoint (src/frame-feed.ts) over a
 * Worker service binding: no URL, and the HA and Access tokens never leave this
 * Worker. Nothing the caller sends is ever rendered or forwarded. It makes
 * exactly these calls, all of which only read:
 *
 *   1. one fixed template (sun, weather, calendars, locks, doors, garage,
 *      thermostats, lights, alarm, and the Samsung TV's device details),
 *   2. GET /api/services, keeping only the service names of the Frame TV
 *      integrations (so the app knows which one is installed),
 *   3. weather.get_forecasts for the weather entity the template found,
 *   4. calendar.get_events for today, for the calendars the template found.
 *
 * It never calls a service that changes anything.
 */
/** Reads Home Assistant's REST API (through the Supervisor, inside the add-on). */
export type HaJson = (path: string, body?: unknown) => Promise<unknown>;

/** Integrations that can drive a Samsung TV or The Frame's Art Mode. */
export const TV_INTEGRATIONS = [
  "samsungtv",
  "smartthings",
  "samsungtv_smart",
  "samsung_frame",
  "framedeck",
  "frame_art_shuffler",
  "samsung_frame_art",
] as const;

/** Of those, the ones whose services we want to know about (art upload and delete). */
export const ART_DOMAINS = ["samsung_frame", "framedeck", "samsungtv_smart", "frame_art_shuffler", "samsung_frame_art"] as const;

export const FRAME_TEMPLATE = `{%- set ns = namespace(weather=[], cal=[], locks=[], doors=[], covers=[], climate=[], alarm=[], tv=[], on=0, total=0) -%}
{%- for s in states.weather -%}
{%- set ns.weather = ns.weather + [{'id': s.entity_id, 'name': s.name, 'state': s.state,
  'temperature': s.attributes.get('temperature'), 'unit': s.attributes.get('temperature_unit'),
  'humidity': s.attributes.get('humidity')}] -%}
{%- endfor -%}
{%- for s in states.calendar -%}
{%- set ns.cal = ns.cal + [{'id': s.entity_id, 'name': s.name, 'state': s.state}] -%}
{%- endfor -%}
{%- for s in states.lock -%}
{%- set ns.locks = ns.locks + [{'id': s.entity_id, 'name': s.name, 'state': s.state}] -%}
{%- endfor -%}
{%- for s in states.binary_sensor | selectattr('attributes.device_class', 'defined')
     | selectattr('attributes.device_class', 'in', ['door', 'garage_door', 'opening']) -%}
{%- set ns.doors = ns.doors + [{'id': s.entity_id, 'name': s.name, 'state': s.state, 'kind': s.attributes.get('device_class')}] -%}
{%- endfor -%}
{%- for s in states.cover | selectattr('attributes.device_class', 'defined')
     | selectattr('attributes.device_class', 'in', ['garage', 'gate', 'door']) -%}
{%- set ns.covers = ns.covers + [{'id': s.entity_id, 'name': s.name, 'state': s.state, 'kind': s.attributes.get('device_class')}] -%}
{%- endfor -%}
{%- for s in states.climate -%}
{%- set ns.climate = ns.climate + [{'id': s.entity_id, 'name': s.name, 'state': s.state,
  'current': s.attributes.get('current_temperature'), 'target': s.attributes.get('temperature'),
  'action': s.attributes.get('hvac_action')}] -%}
{%- endfor -%}
{%- for s in states.alarm_control_panel -%}
{%- set ns.alarm = ns.alarm + [{'id': s.entity_id, 'name': s.name, 'state': s.state}] -%}
{%- endfor -%}
{%- for s in states.light -%}
{%- set ns.total = ns.total + 1 -%}
{%- if s.state == 'on' -%}{%- set ns.on = ns.on + 1 -%}{%- endif -%}
{%- endfor -%}
{%- for i in ${JSON.stringify(TV_INTEGRATIONS).replace(/"/g, "'")} -%}
{%- for e in integration_entities(i) -%}
{%- set d = device_id(e) -%}
{%- set model = (device_attr(d, 'model') or '') if d else '' -%}
{%- set dname = ((device_attr(d, 'name_by_user') or device_attr(d, 'name')) or '') if d else '' -%}
{%- if i != 'smartthings' or 'TV' in dname or 'Frame' in dname or 'LS0' in model or 'TV' in model -%}
{%- set s = states[e] -%}
{%- set ns.tv = ns.tv + [{'id': e, 'integration': i, 'state': s.state if s else 'missing',
  'name': s.name if s else e, 'device': dname, 'deviceId': d,
  'manufacturer': device_attr(d, 'manufacturer') if d else none, 'model': model,
  'modelId': device_attr(d, 'model_id') if d else none, 'sw': device_attr(d, 'sw_version') if d else none,
  'area': area_name(e)}] -%}
{%- endif -%}
{%- endfor -%}
{%- endfor -%}
{%- set sun = states.sun.sun -%}
{{ {'now': now().isoformat(),
    'sun': {'state': sun.state, 'elevation': sun.attributes.get('elevation'), 'azimuth': sun.attributes.get('azimuth')} if sun else none,
    'weather': ns.weather, 'calendars': ns.cal, 'locks': ns.locks, 'doors': ns.doors, 'covers': ns.covers,
    'climate': ns.climate, 'alarm': ns.alarm, 'lights': {'on': ns.on, 'total': ns.total}, 'tv': ns.tv} | tojson }}`;

/* ------------------------------------------------------------------ types */

export interface Named {
  id: string;
  name: string;
  state: string;
}
export interface Kinded extends Named {
  kind: string | null;
}
export interface WeatherNow extends Named {
  temperature: number | null;
  unit: string | null;
  humidity: number | null;
}
export interface Thermostat extends Named {
  current: number | null;
  target: number | null;
  action: string | null;
}
export interface TvEntity extends Named {
  integration: string;
  device: string | null;
  deviceId: string | null;
  manufacturer: string | null;
  model: string | null;
  modelId: string | null;
  sw: string | null;
  area: string | null;
}
export interface ForecastDay {
  datetime: string;
  condition: string | null;
  high: number | null;
  low: number | null;
  precipitationChance: number | null;
}
export interface ForecastHour {
  datetime: string;
  condition: string | null;
  temperature: number | null;
  precipitationChance: number | null;
}
export interface CalendarEvent {
  calendar: string;
  start: string;
  end: string | null;
  allDay: boolean;
  summary: string;
}
export interface Glance {
  takenAt: string;
  haNow: string | null;
  sun: { state: string; elevation: number | null; azimuth: number | null } | null;
  weather: WeatherNow[];
  daily: ForecastDay[];
  hourly: ForecastHour[];
  calendars: Named[];
  events: CalendarEvent[];
  locks: Named[];
  doors: Kinded[];
  covers: Kinded[];
  climate: Thermostat[];
  alarm: Named[];
  lights: { on: number; total: number };
  tv: TvEntity[];
  /** Service names per Frame art integration that is installed, e.g. {samsung_frame: ["upload_artwork", ...]}. */
  artServices: Record<string, string[]>;
  /** What couldn't be read, in plain words; the rest is still returned. */
  problems: string[];
}

/* ------------------------------------------------------------------ cleaning */

const MAX_ITEMS = 60;
const ENTITY = /^[a-z_]+\.[a-z0-9_]+$/;
const str = (v: unknown, max = 120): string | null => (typeof v === "string" && v.length > 0 ? v.slice(0, max) : null);
const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};
const list = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? (v.filter((x) => x && typeof x === "object").slice(0, MAX_ITEMS) as Record<string, unknown>[]) : [];

function named(o: Record<string, unknown>, domain: string): Named | null {
  const id = str(o.id, 255);
  if (!id || !ENTITY.test(id) || !id.startsWith(domain + ".")) return null;
  return { id, name: str(o.name) ?? id, state: str(o.state, 40) ?? "unknown" };
}

function each<T>(v: unknown, domain: string, extra: (o: Record<string, unknown>) => Omit<T, keyof Named>): T[] {
  const out: T[] = [];
  for (const o of list(v)) {
    const n = named(o, domain);
    if (n) out.push({ ...n, ...extra(o) } as T);
  }
  return out;
}

/** Keeps only well-formed parts of the template's answer, with bounded strings. */
export function cleanGlance(raw: unknown): Omit<Glance, "takenAt" | "daily" | "hourly" | "events" | "artServices" | "problems"> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Home Assistant answered in an unexpected shape");
  const o = raw as Record<string, unknown>;
  const sun = o.sun && typeof o.sun === "object" ? (o.sun as Record<string, unknown>) : null;
  const lights = o.lights && typeof o.lights === "object" ? (o.lights as Record<string, unknown>) : {};
  const tv: TvEntity[] = [];
  for (const t of list(o.tv)) {
    const id = str(t.id, 255);
    const integration = str(t.integration, 40);
    if (!id || !ENTITY.test(id) || !integration || !(TV_INTEGRATIONS as readonly string[]).includes(integration)) continue;
    tv.push({
      id,
      integration,
      name: str(t.name) ?? id,
      state: str(t.state, 40) ?? "unknown",
      device: str(t.device),
      deviceId: str(t.deviceId, 64),
      manufacturer: str(t.manufacturer, 64),
      model: str(t.model, 64),
      modelId: str(t.modelId, 64),
      sw: str(t.sw, 64),
      area: str(t.area, 100),
    });
  }
  return {
    haNow: str(o.now, 40),
    sun: sun ? { state: str(sun.state, 40) ?? "unknown", elevation: num(sun.elevation), azimuth: num(sun.azimuth) } : null,
    weather: each<WeatherNow>(o.weather, "weather", (w) => ({ temperature: num(w.temperature), unit: str(w.unit, 8), humidity: num(w.humidity) })),
    calendars: each<Named>(o.calendars, "calendar", () => ({})),
    locks: each<Named>(o.locks, "lock", () => ({})),
    doors: each<Kinded>(o.doors, "binary_sensor", (d) => ({ kind: str(d.kind, 24) })),
    covers: each<Kinded>(o.covers, "cover", (d) => ({ kind: str(d.kind, 24) })),
    climate: each<Thermostat>(o.climate, "climate", (c) => ({ current: num(c.current), target: num(c.target), action: str(c.action, 24) })),
    alarm: each<Named>(o.alarm, "alarm_control_panel", () => ({})),
    lights: { on: Math.max(0, num(lights.on) ?? 0), total: Math.max(0, num(lights.total) ?? 0) },
    tv,
  };
}

/** Keeps only the service names of the Frame art integrations. */
export function cleanArtServices(raw: unknown): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const d of list(Array.isArray(raw) ? raw : [])) {
    const domain = str(d.domain, 40);
    if (!domain || !(ART_DOMAINS as readonly string[]).includes(domain)) continue;
    const services = d.services && typeof d.services === "object" ? Object.keys(d.services as object) : [];
    out[domain] = services.filter((s) => /^[a-z0-9_]{1,64}$/.test(s)).slice(0, 40);
  }
  return out;
}

/** HA's service response: {service_response: {<entity>: {...}}} (or the bare map). */
function responseFor(raw: unknown, entity: string): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const map = (o.service_response && typeof o.service_response === "object" ? o.service_response : o) as Record<string, unknown>;
  const v = map[entity];
  return v && typeof v === "object" ? (v as Record<string, unknown>) : null;
}

export function cleanDaily(raw: unknown, entity: string): ForecastDay[] {
  const r = responseFor(raw, entity);
  return list(r?.forecast)
    .slice(0, 7)
    .flatMap((f) => {
      const datetime = str(f.datetime, 40);
      if (!datetime) return [];
      return [{ datetime, condition: str(f.condition, 24), high: num(f.temperature), low: num(f.templow), precipitationChance: num(f.precipitation_probability) }];
    });
}

export function cleanHourly(raw: unknown, entity: string): ForecastHour[] {
  const r = responseFor(raw, entity);
  return list(r?.forecast)
    .slice(0, 24)
    .flatMap((f) => {
      const datetime = str(f.datetime, 40);
      if (!datetime) return [];
      return [{ datetime, condition: str(f.condition, 24), temperature: num(f.temperature), precipitationChance: num(f.precipitation_probability) }];
    });
}

export function cleanEvents(raw: unknown, calendars: string[]): CalendarEvent[] {
  const out: CalendarEvent[] = [];
  for (const cal of calendars) {
    const r = responseFor(raw, cal);
    for (const e of list(r?.events)) {
      const start = str(e.start, 40);
      const summary = str(e.summary, 120);
      if (!start || !summary) continue;
      out.push({ calendar: cal, start, end: str(e.end, 40), allDay: /^\d{4}-\d{2}-\d{2}$/.test(start), summary });
    }
  }
  return out.sort((a, b) => a.start.localeCompare(b.start)).slice(0, 40);
}

/* ------------------------------------------------------------------ calls */

export const GLANCE_TIMEOUT_MS = 20_000;
export const CAMERA_TIMEOUT_MS = 15_000;
export const CAMERA_MAX_BYTES = 4_000_000;

/** A camera's current picture through the Supervisor's proxy, as a data URI. Null when there isn't one. */
export async function cameraSnapshot(token: string, entityId: string, fetcher: typeof fetch = fetch, base = "http://supervisor/core/api"): Promise<string | null> {
  if (!/^camera\.[a-z0-9_]+$/.test(entityId)) return null;
  try {
    const res = await fetcher(`${base}/camera_proxy/${entityId}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(CAMERA_TIMEOUT_MS),
    });
    const type = (res.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase();
    if (!res.ok || (type !== "image/jpeg" && type !== "image/png")) {
      await res.body?.cancel();
      return null;
    }
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.length < 100 || bytes.length > CAMERA_MAX_BYTES) return null;
    return `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;
  } catch {
    return null;
  }
}

/** The camera to show: the one named in the options, or the first that looks like a doorbell. "off" shows none. */
export function pickCamera(option: string, cameras: string[]): string | null {
  const o = option.trim().toLowerCase();
  if (o === "off" || o === "none") return null;
  if (o) return cameras.includes(o) ? o : null;
  return cameras.find((c) => /door|bell/.test(c)) ?? null;
}

/** Home Assistant through the Supervisor's proxy, with the add-on's own token. */
export function supervisorApi(token: string, fetcher: typeof fetch = fetch, base = "http://supervisor/core/api"): HaJson {
  return async (path, body) => {
    const res = await fetcher(`${base}${path.replace(/^\/api/, "")}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(GLANCE_TIMEOUT_MS),
    });
    if (!res.ok) {
      await res.body?.cancel();
      throw new Error(`Home Assistant answered ${res.status}`);
    }
    try {
      return JSON.parse(await res.text());
    } catch {
      throw new Error("Home Assistant answered in an unexpected shape");
    }
  };
}

/** Picks the weather entity to use: a working one, the default "home" one first. */
export function pickWeather(list: WeatherNow[]): WeatherNow | null {
  const ok = list.filter((w) => w.state !== "unavailable" && w.state !== "unknown");
  return ok.find((w) => /home/.test(w.id)) ?? ok[0] ?? null;
}

/** Start and end of the household's day, from HA's own clock (keeps its UTC offset). */
export function dayBounds(haNow: string | null, fallback: Date): { start: string; end: string } {
  const m = haNow?.match(/^(\d{4}-\d{2}-\d{2})T.*?([+-]\d{2}:\d{2}|Z)$/);
  if (m) return { start: `${m[1]}T00:00:00${m[2]}`, end: `${m[1]}T23:59:59${m[2]}` };
  const d = fallback.toISOString().slice(0, 10);
  return { start: `${d}T00:00:00Z`, end: `${d}T23:59:59Z` };
}

/** Everything the Frame art needs, read in four calls. Parts that fail are listed in problems. */
export async function frameGlance(ha: HaJson, now = new Date()): Promise<Glance> {
  const base = cleanGlance(await ha("/api/template", { template: FRAME_TEMPLATE }));
  const problems: string[] = [];

  let artServices: Record<string, string[]> = {};
  try {
    artServices = cleanArtServices(await ha("/api/services"));
  } catch (e) {
    problems.push(`services: ${(e as Error).message}`);
  }

  let daily: ForecastDay[] = [];
  let hourly: ForecastHour[] = [];
  const wx = pickWeather(base.weather);
  if (wx) {
    try {
      daily = cleanDaily(await ha("/api/services/weather/get_forecasts?return_response", { entity_id: wx.id, type: "daily" }), wx.id);
    } catch (e) {
      problems.push(`daily forecast: ${(e as Error).message}`);
    }
    try {
      hourly = cleanHourly(await ha("/api/services/weather/get_forecasts?return_response", { entity_id: wx.id, type: "hourly" }), wx.id);
    } catch (e) {
      problems.push(`hourly forecast: ${(e as Error).message}`);
    }
  }

  let events: CalendarEvent[] = [];
  const cals = base.calendars.filter((c) => c.state !== "unavailable").map((c) => c.id);
  if (cals.length > 0) {
    const { start, end } = dayBounds(base.haNow, now);
    try {
      events = cleanEvents(
        await ha("/api/services/calendar/get_events?return_response", { entity_id: cals, start_date_time: start, end_date_time: end }),
        cals,
      );
    } catch (e) {
      problems.push(`calendar: ${(e as Error).message}`);
    }
  }

  return { takenAt: now.toISOString(), ...base, daily, hourly, events, artServices, problems };
}
