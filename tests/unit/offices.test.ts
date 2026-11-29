import { describe, expect, it } from "vitest";
import { DEFAULT_HOURS, formatTime, groupDays, openState, parseHours, telHref } from "@/lib/offices";

// Ethiopia is UTC+3: 06:00 UTC = 09:00 in Sodo.
const at = (iso: string) => new Date(iso);

describe("office hours", () => {
  const hours = parseHours(DEFAULT_HOURS);

  it("is open on a weekday morning and says when it closes for lunch", () => {
    // Monday 2026-11-30 09:00 local
    expect(openState(hours, at("2026-11-30T06:00:00Z"))).toEqual({ state: "open", closesAt: "12:30" });
  });

  it("is on a break at lunch and reopens at 13:30", () => {
    expect(openState(hours, at("2026-11-30T09:45:00Z"))).toEqual({ state: "break", reopensAt: "13:30" });
  });

  it("is open in the afternoon until 17:30", () => {
    expect(openState(hours, at("2026-11-30T12:00:00Z"))).toEqual({ state: "open", closesAt: "17:30" });
  });

  it("is closed before opening and opens later the same day", () => {
    expect(openState(hours, at("2026-11-30T04:00:00Z"))).toEqual({ state: "closed", nextDay: 0, opensAt: "08:30" });
  });

  it("on Saturday it is closed until Monday", () => {
    expect(openState(hours, at("2026-12-05T08:00:00Z"))).toEqual({ state: "closed", nextDay: 0, opensAt: "08:30" });
  });

  it("an office with every day closed never opens", () => {
    const closed = parseHours(DEFAULT_HOURS.map((d) => ({ ...d, closed: true })));
    expect(openState(closed, at("2026-11-30T06:00:00Z"))).toEqual({ state: "closed", nextDay: null, opensAt: null });
  });

  it("treats malformed stored hours as closed and drops impossible breaks", () => {
    const parsed = parseHours([{ closed: false, open: "25:00", close: "nope" }, { closed: false, open: "09:00", close: "17:00", breakStart: "18:00", breakEnd: "19:00" }]);
    expect(parsed[0].open).toBe("08:30");
    expect(parsed[1].breakStart).toBeNull();
    expect(parsed[6].closed).toBe(true);
  });

  it("groups Monday–Friday and the weekend", () => {
    const g = groupDays(hours);
    expect(g.map((x) => [x.from, x.to, x.day.closed])).toEqual([
      [0, 4, false],
      [5, 6, true],
    ]);
  });
});

describe("time formats", () => {
  it("English 12-hour", () => {
    expect(formatTime("08:30", "en")).toBe("8:30 AM");
    expect(formatTime("13:30", "en")).toBe("1:30 PM");
    expect(formatTime("00:15", "en")).toBe("12:15 AM");
  });
  it("Ethiopian clock in Amharic", () => {
    expect(formatTime("08:30", "am")).toBe("ከጠዋቱ 2:30");
    expect(formatTime("12:00", "am")).toBe("ከሰዓት 6:00");
    expect(formatTime("13:30", "am")).toBe("ከሰዓት 7:30");
    expect(formatTime("19:00", "am")).toBe("ምሽት 1:00");
    expect(formatTime("06:00", "am")).toBe("ከጠዋቱ 12:00");
  });
  it("phone links", () => {
    expect(telHref("046 551 0000")).toBe("tel:+251465510000");
    expect(telHref("+251 911 22 33 44")).toBe("tel:+251911223344");
  });
});
