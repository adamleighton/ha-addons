/**
 * Turns what Home Assistant reports into what the artwork shows: a few words
 * and numbers, chosen so the picture stays calm. Pure functions.
 */
import type { FeedGlance, TvEntity } from "./feed";
import type { Condition, GlanceData, GlanceEvent, GlanceTile } from "./render";

export const DEFAULT_TIME_ZONE = "America/New_York";

/** Home Assistant's weather conditions, as the painting draws them and as words. */
const CONDITIONS: Record<string, [Condition, string]> = {
  sunny: ["clear", "Sunny"],
  "clear-night": ["clear", "Clear"],
  partlycloudy: ["partlycloudy", "Partly cloudy"],
  cloudy: ["cloudy", "Cloudy"],
  rainy: ["rainy", "Rain"],
  pouring: ["pouring", "Heavy rain"],
  snowy: ["snowy", "Snow"],
  "snowy-rainy": ["snowy", "Sleet"],
  fog: ["fog", "Fog"],
  hail: ["pouring", "Hail"],
  lightning: ["lightning", "Thunderstorms"],
  "lightning-rainy": ["lightning", "Thunderstorms"],
  windy: ["windy", "Windy"],
  "windy-variant": ["windy", "Windy and cloudy"],
  exceptional: ["cloudy", "Unusual weather"],
};

export function condition(state: string | null | undefined): { condition: Condition; words: string } {
  const c = CONDITIONS[state ?? ""];
  return c ? { condition: c[0], words: c[1] } : { condition: "partlycloudy", words: "Weather" };
}

const WET = new Set(["rainy", "pouring", "snowy", "snowy-rainy", "hail", "lightning-rainy"]);

function clock(iso: string, tz: string): string {
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz })
    .format(new Date(iso))
    .replace(":00", "");
}

/** The calendar day (YYYY-MM-DD) of a moment in a time zone. */
export function localDay(ms: number, tz: string): string {
  // Built from parts: a system without the en-CA locale would otherwise answer "12/27/2026".
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(ms));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Milliseconds since epoch of the most recent local midnight. */
export function startOfDay(ms: number, tz: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", hour: "numeric", minute: "numeric", second: "numeric" })
      .formatToParts(new Date(ms))
      .map((p) => [p.type, p.value]),
  );
  const since = (Number(parts.hour) * 3600 + Number(parts.minute) * 60 + Number(parts.second)) * 1000;
  return ms - since - (ms % 1000);
}

/** One short line about what's coming: rain starting or stopping, or tomorrow. */
export function outlook(g: FeedGlance, nowMs: number, tz: string): string | undefined {
  const current = g.weather.find((w) => w.state !== "unavailable");
  const wetNow = WET.has(current?.state ?? "");
  const ahead = g.hourly.filter((h) => Date.parse(h.datetime) > nowMs).slice(0, 12);
  if (wetNow) {
    const dry = ahead.find((h) => !WET.has(h.condition ?? "") && (h.precipitationChance ?? 0) < 40);
    const kind = current?.state === "snowy" ? "Snow" : "Rain";
    return dry ? `${kind} until ${clock(dry.datetime, tz)}` : `${kind} for the rest of the day`;
  }
  const wet = ahead.find((h) => WET.has(h.condition ?? "") || (h.precipitationChance ?? 0) >= 50);
  if (wet) {
    const kind = wet.condition === "snowy" || wet.condition === "snowy-rainy" ? "Snow" : "Rain";
    return `${kind} likely after ${clock(wet.datetime, tz)}`;
  }
  // After about 6 PM, look at tomorrow.
  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: tz }).format(new Date(nowMs)));
  if (hour >= 18) {
    const today = localDay(nowMs, tz);
    const tomorrow = g.daily.find((d) => localDay(Date.parse(d.datetime), tz) > today);
    if (tomorrow && tomorrow.high !== null) {
      return `Tomorrow ${Math.round(tomorrow.high)}°, ${condition(tomorrow.condition).words.toLowerCase()}`;
    }
  }
  return undefined;
}

/** Today's events that haven't ended, all-day ones first. */
export interface TodayItem extends GlanceEvent {
  /** Sorts the day: "0" all-day, then "1" + ISO start time. */
  sort: string;
}

export function upcoming(g: FeedGlance, nowMs: number, tz: string, extra: TodayItem[] = []): GlanceEvent[] {
  const today = localDay(nowMs, tz);
  const seen = new Set<string>();
  const out: TodayItem[] = [...extra];
  for (const e of g.events) {
    const key = `${e.start}|${e.summary}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (e.allDay) {
      if (e.start.slice(0, 10) <= today && (!e.end || e.end.slice(0, 10) > today || e.end.slice(0, 10) === e.start.slice(0, 10)))
        out.push({ when: "All day", title: e.summary, sort: "0" });
      continue;
    }
    const end = e.end ? Date.parse(e.end) : Date.parse(e.start) + 3600_000;
    if (end <= nowMs || localDay(Date.parse(e.start), tz) !== today) continue;
    out.push({ when: clock(e.start, tz), title: e.summary, sort: `1${e.start}` });
  }
  return out.sort((a, b) => a.sort.localeCompare(b.sort)).map(({ when, title }) => ({ when, title }));
}

/** Up to four calm tiles about the house. Something open or unlocked shows as an alert. */
/** A short name for a door sensor, e.g. "Door - Sliding Lock Door" -> "Sliding door". */
export function doorName(name: string): string {
  if (/slid/i.test(name)) return "Sliding door";
  const n = name.replace(/^door\s*-\s*/i, "").replace(/\s*(sensor|lock)\b/gi, "").trim();
  return n || "A door";
}

export function houseTiles(g: FeedGlance, lockSensors: string[] = []): GlanceTile[] {
  const tiles: GlanceTile[] = [];
  const locks = g.locks.filter((l) => l.state !== "unavailable" && l.state !== "unknown");
  // Sensors that count as locks (a sliding door's lock sensor): "on" means unlocked.
  const sensorLocks = g.doors.filter((d) => lockSensors.includes(d.id) && d.state !== "unavailable" && d.state !== "unknown");
  const openDoors = g.doors.filter((d) => d.kind !== "garage_door" && d.state === "on" && !lockSensors.includes(d.id));
  if (locks.length || sensorLocks.length) {
    const unlocked = [
      ...locks.filter((l) => l.state !== "locked").map(() => "Unlocked"),
      ...sensorLocks.filter((d) => d.state === "on").map((d) => `${doorName(d.name)} unlocked`),
    ];
    tiles.push(unlocked.length === 0 ? { label: "Doors", value: "Locked" } : { label: "Doors", value: unlocked.length === 1 ? unlocked[0]! : `${unlocked.length} unlocked`, alert: true });
  } else if (g.doors.some((d) => d.kind !== "garage_door")) {
    tiles.push(openDoors.length === 0 ? { label: "Doors", value: "Closed" } : { label: "Doors", value: openDoors.length === 1 ? "Open" : `${openDoors.length} open`, alert: true });
  }

  const garage = g.covers.filter((c) => c.kind === "garage" && c.state !== "unavailable");
  const garageSensors = g.doors.filter((d) => d.kind === "garage_door" && d.state !== "unavailable");
  if (garage.length) {
    const open = garage.filter((c) => c.state !== "closed");
    tiles.push(open.length === 0 ? { label: "Garage", value: "Closed" } : { label: "Garage", value: "Open", alert: true });
  } else if (garageSensors.length) {
    const open = garageSensors.filter((d) => d.state === "on");
    tiles.push(open.length === 0 ? { label: "Garage", value: "Closed" } : { label: "Garage", value: "Open", alert: true });
  }

  const temps = g.climate.map((c) => c.current).filter((t): t is number => t !== null);
  if (temps.length) tiles.push({ label: "Inside", value: `${Math.round(temps.reduce((a, b) => a + b, 0) / temps.length)}°` });

  const alarm = g.alarm.find((a) => a.state !== "unavailable");
  if (alarm && tiles.length < 4) {
    const armed = alarm.state.startsWith("armed");
    tiles.push({ label: "Alarm", value: armed ? "Armed" : alarm.state === "triggered" ? "Sounding" : "Off", alert: alarm.state === "triggered" });
  }
  return tiles.slice(0, 4);
}

export interface NetworkToday {
  todayBytes: number;
  hourly: number[];
}

/** Everything the picture needs, from one glance (and today's network use, if read). */
export function toGlanceData(g: FeedGlance, net: NetworkToday | undefined, nowMs: number, tz = DEFAULT_TIME_ZONE, extra: TodayItem[] = [], lockSensors: string[] = []): GlanceData {
  const w = g.weather.find((x) => x.state !== "unavailable" && x.state !== "unknown");
  const today = localDay(nowMs, tz);
  const day = g.daily.find((d) => localDay(Date.parse(d.datetime), tz) === today) ?? g.daily[0];
  const sun = g.sun && g.sun.elevation !== null && g.sun.azimuth !== null ? { elevation: g.sun.elevation, azimuth: g.sun.azimuth } : undefined;
  const c = condition(w?.state);
  // At night "sunny" isn't right; Home Assistant usually says clear-night, but not every source does.
  const words = sun && sun.elevation < -6 && c.words === "Sunny" ? "Clear" : c.words;
  return {
    now: new Date(nowMs).toISOString(),
    timeZone: tz,
    sun,
    weather:
      w && w.temperature !== null
        ? {
            temperature: w.temperature,
            condition: c.condition,
            summary: words,
            high: day?.high ?? undefined,
            low: day?.low ?? undefined,
            outlook: outlook(g, nowMs, tz),
          }
        : undefined,
    // The calendar is off for now: only games and the front door make the Today list.
    events: upcoming({ ...g, events: [] }, nowMs, tz, extra),
    house: houseTiles(g, lockSensors),
    network: net,
  };
}

/** What the app found about the TV and Home Assistant, for the status page (and for setting up the push). */
export interface Found {
  at: number;
  tv: Pick<TvEntity, "id" | "integration" | "state" | "device" | "manufacturer" | "model" | "modelId" | "sw" | "area">[];
  artServices: Record<string, string[]>;
  weather: string | null;
  calendars: { id: string; name: string }[];
  counts: { locks: number; doors: number; covers: number; climate: number; lights: number; alarm: number; events: number };
  problems: string[];
}

export function found(g: FeedGlance, nowMs: number): Found {
  return {
    at: nowMs,
    tv: g.tv.slice(0, 30).map(({ id, integration, state, device, manufacturer, model, modelId, sw, area }) => ({ id, integration, state, device, manufacturer, model, modelId, sw, area })),
    artServices: g.artServices,
    weather: g.weather.find((w) => w.state !== "unavailable")?.id ?? null,
    calendars: g.calendars.slice(0, 20).map(({ id, name }) => ({ id, name })),
    counts: {
      locks: g.locks.length,
      doors: g.doors.length,
      covers: g.covers.length,
      climate: g.climate.length,
      lights: g.lights.total,
      alarm: g.alarm.length,
      events: g.events.length,
    },
    problems: g.problems.slice(0, 10),
  };
}

/** Bytes from a value in a data-size unit. */
export function toBytes(value: number, unit: string | null): number {
  const u = (unit ?? "B").trim();
  const factors: Record<string, number> = {
    B: 1, bit: 1 / 8, kB: 1e3, KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12, KiB: 1024, MiB: 1024 ** 2, GiB: 1024 ** 3, TiB: 1024 ** 4,
  };
  return value * (factors[u] ?? 1);
}
