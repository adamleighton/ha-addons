/** Today's whole-house network use, from the eero integration's sensors in Home Assistant. */
import type { HaJson } from "./frame-feed";
import { startOfDay, toBytes, type NetworkToday } from "./glance";

/** The eero network's own "data usage day" sensor (the whole house, not one device). */
export const NETWORK_TEMPLATE = `{%- set ns = namespace(out=[]) -%}
{%- for e in integration_entities('eero') | select('match', 'sensor[.].*_data_usage_day$') -%}
{%- set d = device_id(e) -%}
{%- if d and device_attr(d, 'model') == 'Network' -%}
{%- set ns.out = ns.out + [{'id': e, 'state': states(e), 'unit': state_attr(e, 'unit_of_measurement')}] -%}
{%- endif -%}
{%- endfor -%}
{{ ns.out | tojson }}`;

interface Sensor {
  id: string;
  state: string;
  unit: string | null;
}

/** Bytes used in each hour since midnight, from a counter's history (it resets at midnight). */
export function hourlyFromHistory(points: { t: number; v: number }[], midnight: number, nowMs: number, unit: string | null): number[] {
  const hours = Math.max(1, Math.ceil((nowMs - midnight) / 3600_000));
  const out = new Array<number>(hours).fill(0);
  const pts = points.filter((p) => p.t >= midnight && p.t <= nowMs && Number.isFinite(p.v)).sort((a, b) => a.t - b.t);
  for (let i = 1; i < pts.length; i++) {
    const delta = pts[i]!.v - pts[i - 1]!.v;
    if (delta <= 0) continue; // a reset or no change
    const h = Math.floor((pts[i]!.t - midnight) / 3600_000);
    if (h >= 0 && h < hours) out[h]! += toBytes(delta, unit);
  }
  return out;
}

export async function networkToday(ha: HaJson, nowMs: number, tz: string): Promise<NetworkToday | undefined> {
  const raw = await ha("/api/template", { template: NETWORK_TEMPLATE });
  const sensors = (Array.isArray(raw) ? raw : []) as Sensor[];
  const s = sensors.find((x) => typeof x.id === "string" && x.id.startsWith("sensor."));
  if (!s) return undefined;
  const total = Number(s.state);
  if (!Number.isFinite(total) || total < 0) return undefined;
  const midnight = startOfDay(nowMs, tz);
  let hourly: number[] = [];
  try {
    const path = `/api/history/period/${new Date(midnight).toISOString()}?filter_entity_id=${encodeURIComponent(s.id)}&end_time=${encodeURIComponent(new Date(nowMs).toISOString())}&minimal_response&no_attributes`;
    const hist = (await ha(path)) as { state: string; last_changed?: string }[][];
    const pts = (hist?.[0] ?? []).map((p) => ({ t: Date.parse(p.last_changed ?? ""), v: Number(p.state) }));
    hourly = hourlyFromHistory(pts, midnight, nowMs, s.unit);
  } catch {
    hourly = [];
  }
  return { todayBytes: toBytes(total, s.unit), hourly };
}
