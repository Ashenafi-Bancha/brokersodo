/**
 * Government offices: categories, weekly hours, "open now" and time formatting.
 * Pure functions (no database), shared by pages, admin and the chat assistant.
 */

export const OFFICE_CATEGORIES = [
  "CITY_ADMIN",
  "ZONE_ADMIN",
  "WOREDA",
  "KEBELE",
  "REVENUE",
  "LAND",
  "MUNICIPALITY",
  "VITAL_EVENTS",
  "IMMIGRATION",
  "TRANSPORT",
  "TRADE",
  "COURT",
  "POLICE",
  "HEALTH",
  "EDUCATION",
  "LABOR_SOCIAL",
  "AGRICULTURE",
  "WATER",
  "ELECTRICITY",
  "TELECOM",
  "POSTAL",
  "OTHER",
] as const;
export type OfficeCategory = (typeof OFFICE_CATEGORIES)[number];
export const isOfficeCategory = (v: unknown): v is OfficeCategory => typeof v === "string" && (OFFICE_CATEGORIES as readonly string[]).includes(v);

/** One day of the week. Times are 24-hour "HH:MM" in Ethiopian local time (UTC+3). */
export type DayHours = { closed: boolean; open: string; close: string; breakStart?: string | null; breakEnd?: string | null };
/** Monday first. */
export type WeekHours = DayHours[];

/** Typical Ethiopian government hours: weekdays 8:30–12:30 and 1:30–5:30, closed weekends. */
export const DEFAULT_HOURS: WeekHours = [0, 1, 2, 3, 4, 5, 6].map((d) => ({
  closed: d >= 5,
  open: "08:30",
  close: "17:30",
  breakStart: "12:30",
  breakEnd: "13:30",
}));

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** Reads stored hours safely; anything malformed becomes "closed". */
export function parseHours(v: unknown): WeekHours {
  const arr = Array.isArray(v) ? v : [];
  return [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const d = (arr[i] ?? {}) as Record<string, unknown>;
    const open = typeof d.open === "string" && HHMM.test(d.open) ? d.open : "08:30";
    const close = typeof d.close === "string" && HHMM.test(d.close) ? d.close : "17:30";
    const bs = typeof d.breakStart === "string" && HHMM.test(d.breakStart) ? d.breakStart : null;
    const be = typeof d.breakEnd === "string" && HHMM.test(d.breakEnd) ? d.breakEnd : null;
    const validBreak = bs && be && toMin(open) < toMin(bs) && toMin(bs) < toMin(be) && toMin(be) < toMin(close);
    return { closed: d.closed !== false || toMin(open) >= toMin(close), open, close, breakStart: validBreak ? bs : null, breakEnd: validBreak ? be : null };
  });
}

/** True when there is at least one open day (an office with no hours entered shows none). */
export const hasHours = (v: unknown) => Array.isArray(v) && v.length === 7 && parseHours(v).some((d) => !d.closed);

/** Day index (Monday = 0) and minutes since midnight in Ethiopia for a moment in time. */
export function ethiopiaClock(now: Date): { day: number; minutes: number } {
  // Ethiopia is UTC+3 all year (no daylight saving).
  const t = new Date(now.getTime() + 3 * 3600_000);
  return { day: (t.getUTCDay() + 6) % 7, minutes: t.getUTCHours() * 60 + t.getUTCMinutes() };
}

export type OpenState =
  | { state: "open"; closesAt: string }
  | { state: "break"; reopensAt: string }
  | { state: "closed"; nextDay: number | null; opensAt: string | null };

/** Is the office open at this moment, and when does that change? */
export function openState(hours: WeekHours, now = new Date()): OpenState {
  const { day, minutes } = ethiopiaClock(now);
  const today = hours[day];
  if (today && !today.closed) {
    const o = toMin(today.open);
    const c = toMin(today.close);
    if (minutes >= o && minutes < c) {
      if (today.breakStart && today.breakEnd && minutes >= toMin(today.breakStart) && minutes < toMin(today.breakEnd)) return { state: "break", reopensAt: today.breakEnd };
      return { state: "open", closesAt: today.breakStart && minutes < toMin(today.breakStart) ? today.breakStart : today.close };
    }
    if (minutes < o) return { state: "closed", nextDay: day, opensAt: today.open };
  }
  for (let k = 1; k <= 7; k++) {
    const d = (day + k) % 7;
    if (!hours[d].closed) return { state: "closed", nextDay: d, opensAt: hours[d].open };
  }
  return { state: "closed", nextDay: null, opensAt: null };
}

/**
 * "8:30 AM" in English; in Amharic the Ethiopian clock, which starts at sunrise:
 * 08:30 → "ከጠዋቱ 2:30", 13:30 → "ከሰዓት 7:30", 19:00 → "ምሽት 1:00".
 */
export function formatTime(t: string, locale: string): string {
  const h = Number(t.slice(0, 2));
  const m = t.slice(3, 5);
  if (locale === "am") {
    const eth = (h + 6) % 12 || 12;
    const period = h >= 6 && h < 12 ? "ከጠዋቱ" : h >= 12 && h < 18 ? "ከሰዓት" : h >= 18 ? "ምሽት" : "ሌሊት";
    return `${period} ${eth}:${m}`;
  }
  const h12 = h % 12 || 12;
  return `${h12}:${m} ${h < 12 ? "AM" : "PM"}`;
}

/** Days with the same hours grouped, for compact display: [{ from: 0, to: 4, day }]. */
export function groupDays(hours: WeekHours): { from: number; to: number; day: DayHours }[] {
  const key = (d: DayHours) => (d.closed ? "closed" : `${d.open}-${d.close}-${d.breakStart ?? ""}-${d.breakEnd ?? ""}`);
  const out: { from: number; to: number; day: DayHours }[] = [];
  hours.forEach((d, i) => {
    const last = out[out.length - 1];
    if (last && key(last.day) === key(d) && last.to === i - 1) last.to = i;
    else out.push({ from: i, to: i, day: d });
  });
  return out;
}

/** schema.org openingHoursSpecification (search engines). */
export function openingHoursSpec(hours: WeekHours) {
  const names = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  return hours.flatMap((d, i) => {
    if (d.closed) return [];
    const spans = d.breakStart && d.breakEnd ? [[d.open, d.breakStart], [d.breakEnd, d.close]] : [[d.open, d.close]];
    return spans.map(([opens, closes]) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: `https://schema.org/${names[i]}`, opens, closes }));
  });
}

/** Phone numbers typed with spaces or 0-prefix are kept as typed for display, plus a tel: form. */
export const telHref = (p: string) => `tel:${p.replace(/[^\d+]/g, "").replace(/^0/, "+251")}`;

/** Editor values for an office (admin). */
export type OfficeDraft = {
  nameEn: string;
  nameAm: string;
  category: string;
  descriptionEn: string;
  descriptionAm: string;
  phones: string[];
  email: string;
  website: string;
  addressEn: string;
  addressAm: string;
  areaId: string;
  lat: number | null;
  lng: number | null;
  hours: DayHours[];
  hoursNoteEn: string;
  hoursNoteAm: string;
  isActive: boolean;
  featured: boolean;
  services: { nameEn: string; nameAm: string; requirements: string; fee: string; duration: string }[];
};

export const emptyOffice = (): OfficeDraft => ({
  nameEn: "",
  nameAm: "",
  category: "KEBELE",
  descriptionEn: "",
  descriptionAm: "",
  phones: [""],
  email: "",
  website: "",
  addressEn: "",
  addressAm: "",
  areaId: "",
  lat: null,
  lng: null,
  hours: DEFAULT_HOURS.map((d) => ({ ...d })),
  hoursNoteEn: "",
  hoursNoteAm: "",
  isActive: true,
  featured: false,
  services: [],
});
