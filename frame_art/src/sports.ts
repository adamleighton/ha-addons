/**
 * Today's games for Adam's teams, and golf's big events, from ESPN's public
 * scoreboards. Unofficial and undocumented: if a feed fails or changes shape,
 * that team's line is left out and the rest of the picture still draws.
 */
import { localDay, type TodayItem } from "./glance";

export interface Team {
  label: string;
  /** ESPN sport/league path, e.g. football/nfl. */
  league: string;
  /** ESPN team id or abbreviation as the scoreboard reports it. */
  id: string;
  query?: string;
}

export const TEAMS: Team[] = [
  { label: "Ohio State", league: "football/college-football", id: "194", query: "groups=80&limit=400" },
  { label: "Bengals", league: "football/nfl", id: "4" },
  { label: "Reds", league: "baseball/mlb", id: "17" },
  { label: "FC Cincinnati", league: "soccer/usa.1", id: "18267" },
];

/** Golf events worth a line: the four majors, The Players, the Tour Championship, the Ryder Cup. */
export const BIG_GOLF = [/\bmasters\b/i, /^pga championship/i, /\bu\.?s\.? open\b/i, /^the open\b|open championship/i, /\bplayers championship\b/i, /\btour championship\b/i, /\bryder cup\b/i];

const BASE = "https://site.api.espn.com/apis/site/v2/sports";

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

function clock(iso: string, tz: string): string {
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(new Date(iso)).replace(":00", "");
}

/** One line for a team's game today, or null if the team isn't in this scoreboard. */
export function gameLine(scoreboard: Json, team: Team, tz: string, todayIso: string): TodayItem | null {
  for (const ev of Array.isArray(scoreboard?.events) ? scoreboard.events : []) {
    const comp = ev?.competitions?.[0];
    const sides: Json[] = Array.isArray(comp?.competitors) ? comp.competitors : [];
    const us = sides.find((c) => String(c?.id ?? c?.team?.id) === team.id);
    const them = sides.find((c) => c !== us);
    if (!us || !them || typeof ev.date !== "string") continue;
    if (localDay(Date.parse(ev.date), tz) !== todayIso) continue;
    const opp = String(them.team?.shortDisplayName ?? them.team?.displayName ?? "").slice(0, 30) || "opponent";
    const state = String(ev.status?.type?.state ?? comp?.status?.type?.state ?? "pre");
    const ours = Number(us.score?.displayValue ?? us.score);
    const theirs = Number(them.score?.displayValue ?? them.score);
    const sort = `1${new Date(ev.date).toISOString()}`;
    if (state === "in" && Number.isFinite(ours) && Number.isFinite(theirs)) {
      return { when: "Live", title: `${team.label} ${ours}, ${opp} ${theirs}`, sort };
    }
    if (state === "post" && Number.isFinite(ours) && Number.isFinite(theirs)) {
      const verb = ours > theirs ? "won" : ours < theirs ? "lost" : "tied";
      return { when: "Final", title: `${team.label} ${verb} ${Math.max(ours, theirs)}–${Math.min(ours, theirs)}`, sort };
    }
    const where = us.homeAway === "home" ? "vs" : "at";
    return { when: clock(ev.date, tz), title: `${team.label} ${where} ${opp}`, sort };
  }
  return null;
}

/** A line for a big golf event under way (or starting) today. */
export function golfLine(scoreboard: Json, nowMs: number): TodayItem | null {
  for (const ev of Array.isArray(scoreboard?.events) ? scoreboard.events : []) {
    const name = String(ev?.name ?? ev?.shortName ?? "");
    if (!BIG_GOLF.some((re) => re.test(name))) continue;
    const start = Date.parse(ev.date ?? "");
    const end = Date.parse(ev.endDate ?? "") || start + 4 * 86400_000;
    if (!(start - 86400_000 <= nowMs && nowMs <= end + 86400_000)) continue;
    const state = String(ev.status?.type?.state ?? "pre");
    if (state === "post" && nowMs > end) continue;
    const round = Number(ev.competitions?.[0]?.status?.period ?? ev.status?.period);
    const tidy = name.replace(/\s+presented by.*$/i, "").slice(0, 40);
    return { when: "Golf", title: state === "in" && round ? `${tidy}, round ${round}` : tidy, sort: "0" };
  }
  return null;
}

export async function todaysGames(nowMs: number, tz: string, fetcher: typeof fetch = fetch): Promise<TodayItem[]> {
  const today = localDay(nowMs, tz);
  const ymd = today.replace(/-/g, "");
  const get = async (path: string): Promise<Json | null> => {
    try {
      const res = await fetcher(`${BASE}/${path}`, { signal: AbortSignal.timeout(10_000), headers: { Accept: "application/json" } });
      return res.ok ? ((await res.json()) as Json) : null;
    } catch {
      return null;
    }
  };
  const lines = await Promise.all([
    ...TEAMS.map(async (t) => {
      const board = await get(`${t.league}/scoreboard?dates=${ymd}${t.query ? `&${t.query}` : ""}`);
      return board ? gameLine(board, t, tz, today) : null;
    }),
    get("golf/pga/scoreboard").then((b) => (b ? golfLine(b, nowMs) : null)),
  ]);
  return lines.filter((l): l is TodayItem => l !== null);
}
