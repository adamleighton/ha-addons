import type { GlanceData } from "./render";

/** Made-up data for previews (--sample). */
export const SAMPLE: GlanceData = {
  now: "2026-12-27T20:45:00Z",
  timeZone: "America/New_York",
  sun: { elevation: 14, azimuth: 222 },
  weather: { temperature: 41, condition: "cloudy", summary: "Mostly cloudy", high: 44, low: 33, outlook: "Rain likely after 6 PM" },
  events: [
    { when: "5:30 PM", title: "Dinner at Grandma's" },
    { when: "7:00 PM", title: "Bengals at Ravens" },
  ],
  house: [
    { label: "Doors", value: "Locked" },
    { label: "Garage", value: "Closed" },
    { label: "Inside", value: "68°" },
    { label: "Lights", value: "4 on" },
  ],
  network: { todayBytes: 31.5e9, hourly: [0.6, 0.4, 0.3, 0.3, 0.2, 0.3, 0.9, 2.1, 2.8, 3.2, 2.6, 2.2, 2.9, 3.4, 4.1, 5.2].map((g) => g * 1e9) },
};
