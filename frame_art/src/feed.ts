/**
 * What the home dashboard Worker's two read-only entrypoints return
 * (ha-dashboard src/lib/frame-feed.ts and src/lib/network-feed.ts). Reached
 * over service bindings, so there is no URL and no shared secret.
 */

export interface Named {
  id: string;
  name: string;
  state: string;
}
export interface Kinded extends Named {
  kind: string | null;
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

export interface FeedGlance {
  takenAt: string;
  haNow: string | null;
  sun: { state: string; elevation: number | null; azimuth: number | null } | null;
  weather: (Named & { temperature: number | null; unit: string | null; humidity: number | null })[];
  daily: { datetime: string; condition: string | null; high: number | null; low: number | null; precipitationChance: number | null }[];
  hourly: { datetime: string; condition: string | null; temperature: number | null; precipitationChance: number | null }[];
  calendars: Named[];
  events: { calendar: string; start: string; end: string | null; allDay: boolean; summary: string }[];
  locks: Named[];
  doors: Kinded[];
  covers: Kinded[];
  climate: (Named & { current: number | null; target: number | null; action: string | null })[];
  alarm: Named[];
  lights: { on: number; total: number };
  tv: TvEntity[];
  artServices: Record<string, string[]>;
  problems: string[];
}

/** ha-dashboard's FrameFeed entrypoint. */
export interface FrameFeed {
  glance(): Promise<FeedGlance>;
}

export interface NetSensor {
  id: string;
  state: string;
  unit: string | null;
  model: string | null;
  device: string | null;
}
export interface NetStats {
  units: Record<string, string | null>;
  rows: Record<string, { start: number; change: number | null; mean: number | null; max: number | null }[]>;
}

/** ha-dashboard's NetworkFeed entrypoint (the same one the network app uses). */
export interface NetworkFeed {
  snapshot(): Promise<{ takenAt: string; sensors: NetSensor[] }>;
  statistics(ids: string[], start: number, end: number, period: "5minute" | "hour" | "day"): Promise<NetStats>;
}
