import { describe, expect, it } from "vitest";
import { gameLine, golfLine, todaysGames, TEAMS } from "../src/sports";
import { hourlyFromHistory } from "../src/network";
import { supervisorApi } from "../src/frame-feed";

const TZ = "America/New_York";
const bengals = TEAMS.find((t) => t.label === "Bengals")!;

function board(state: string, date: string, ours: number | null, theirs: number | null, home = true) {
  return {
    events: [
      {
        date,
        status: { type: { state } },
        competitions: [
          {
            competitors: [
              { id: "4", homeAway: home ? "home" : "away", score: ours === null ? undefined : String(ours), team: { id: "4", shortDisplayName: "Bengals" } },
              { id: "5", homeAway: home ? "away" : "home", score: theirs === null ? undefined : String(theirs), team: { id: "5", shortDisplayName: "Browns" } },
            ],
          },
        ],
      },
    ],
  };
}

describe("gameLine", () => {
  it("shows the kickoff time before a home game", () => {
    const line = gameLine(board("pre", "2026-12-27T18:00Z", null, null), bengals, TZ, "2026-12-27");
    expect(line).toMatchObject({ when: "1 PM", title: "Bengals vs Browns" });
  });
  it("says 'at' for an away game", () => {
    const line = gameLine(board("pre", "2026-12-27T21:25Z", null, null, false), bengals, TZ, "2026-12-27");
    expect(line?.title).toBe("Bengals at Browns");
    expect(line?.when).toBe("4:25 PM");
  });
  it("shows the live score", () => {
    expect(gameLine(board("in", "2026-12-27T18:00Z", 14, 10), bengals, TZ, "2026-12-27")).toMatchObject({ when: "Live", title: "Bengals 14, Browns 10" });
  });
  it("says who won once it's over", () => {
    expect(gameLine(board("post", "2026-12-27T18:00Z", 20, 27), bengals, TZ, "2026-12-27")?.title).toBe("Bengals lost 27–20");
  });
  it("leaves out a game on another day", () => {
    expect(gameLine(board("pre", "2026-12-28T18:00Z", null, null), bengals, TZ, "2026-12-27")).toBeNull();
  });
  it("leaves out a scoreboard without the team, or one in an odd shape", () => {
    expect(gameLine({ events: [] }, bengals, TZ, "2026-12-27")).toBeNull();
    expect(gameLine({ nonsense: true }, bengals, TZ, "2026-12-27")).toBeNull();
  });
});

describe("golfLine", () => {
  const ev = (name: string, state = "in") => ({
    events: [{ name, date: "2027-04-08T11:00Z", endDate: "2027-04-11T23:00Z", status: { type: { state } }, competitions: [{ status: { period: 2 } }] }],
  });
  const now = Date.parse("2027-04-09T16:00Z");
  it("shows a major with its round", () => {
    expect(golfLine(ev("Masters Tournament"), now)).toMatchObject({ when: "Golf", title: "Masters Tournament, round 2" });
  });
  it("skips ordinary tour events", () => {
    expect(golfLine(ev("Valero Texas Open"), now)).toBeNull();
  });
  it("skips a big event that isn't on this week", () => {
    expect(golfLine(ev("Masters Tournament"), Date.parse("2027-05-01T12:00Z"))).toBeNull();
  });
});

describe("todaysGames", () => {
  it("keeps the other lines when one feed fails", async () => {
    const fetcher = (async (url: string) => {
      if (String(url).includes("football/nfl")) return new Response(JSON.stringify(board("pre", "2026-12-27T18:00Z", null, null)));
      if (String(url).includes("mlb")) throw new Error("down");
      return new Response("{}", { status: 500 });
    }) as typeof fetch;
    const lines = await todaysGames(Date.parse("2026-12-27T15:00Z"), TZ, fetcher);
    expect(lines.map((l) => l.title)).toEqual(["Bengals vs Browns"]);
  });
  it("is empty in the offseason", async () => {
    const fetcher = (async () => new Response(JSON.stringify({ events: [] }))) as typeof fetch;
    expect(await todaysGames(Date.parse("2026-12-27T15:00Z"), TZ, fetcher)).toEqual([]);
  });
});

describe("hourlyFromHistory", () => {
  const midnight = Date.parse("2026-12-27T05:00Z");
  it("adds each rise in the counter to its hour and ignores the midnight reset", () => {
    const pts = [
      { t: midnight - 600_000, v: 900 },
      { t: midnight + 60_000, v: 0 },
      { t: midnight + 1_800_000, v: 1 },
      { t: midnight + 4_000_000, v: 3 },
      { t: midnight + 4_100_000, v: 3 },
    ];
    const out = hourlyFromHistory(pts, midnight, midnight + 3 * 3600_000 - 1, "MB");
    expect(out).toHaveLength(3);
    expect(out[0]).toBeGreaterThan(0);
    expect(out[1]).toBeGreaterThan(out[0]!);
    expect(out[2]).toBe(0);
  });
});

describe("supervisorApi", () => {
  it("calls the Supervisor's proxy without a doubled /api and sends the token", async () => {
    let seen: { url: string; init?: RequestInit } | null = null;
    const fetcher = (async (url: string, init?: RequestInit) => {
      seen = { url, init };
      return new Response('{"ok":1}');
    }) as typeof fetch;
    const ha = supervisorApi("tok", fetcher);
    expect(await ha("/api/template", { template: "x" })).toEqual({ ok: 1 });
    expect(seen!.url).toBe("http://supervisor/core/api/template");
    expect((seen!.init!.headers as Record<string, string>).Authorization).toBe("Bearer tok");
    expect(seen!.init!.method).toBe("POST");
  });
  it("reports a refusal plainly", async () => {
    const fetcher = (async () => new Response("no", { status: 401 })) as typeof fetch;
    await expect(supervisorApi("tok", fetcher)("/api/config")).rejects.toThrow("401");
  });
});

import { doorName, houseTiles } from "../src/glance";

describe("doors with a lock sensor", () => {
  const base = { locks: [{ id: "lock.front", name: "Front Door Deadbolt", state: "locked" }], doors: [{ id: "binary_sensor.door_sensor_door", name: "Door - Sliding Lock Door", state: "on", kind: "door" }], covers: [], climate: [], lights: { on: 0, total: 0 }, alarm: [] } as never;
  it("names the sliding door when it's unlocked", () => {
    expect(houseTiles(base, ["binary_sensor.door_sensor_door"])[0]).toMatchObject({ label: "Doors", value: "Sliding door unlocked", alert: true });
  });
  it("reads Locked when the sensor is off", () => {
    const off = { ...(base as object), doors: [{ id: "binary_sensor.door_sensor_door", name: "Door - Sliding Lock Door", state: "off", kind: "door" }] } as never;
    expect(houseTiles(off, ["binary_sensor.door_sensor_door"])[0]).toMatchObject({ value: "Locked" });
  });
  it("shortens names", () => expect(doorName("Door - Sliding Lock Door")).toBe("Sliding door"));
});
