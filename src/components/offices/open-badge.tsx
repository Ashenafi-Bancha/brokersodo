"use client";
import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { ethiopiaClock, formatTime, openState, type WeekHours } from "@/lib/offices";
import { cn } from "@/lib/utils";

/** The current minute, starting from the server's time so the first render matches. */
export function useNow(serverNow: number) {
  const [now, setNow] = React.useState(serverNow);
  React.useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** "Open now · until 12:30 PM", "Lunch break · opens again 1:30 PM", "Closed · opens Monday 8:30 AM". */
export function OpenBadge({ hours, serverNow, className, size = "sm" }: { hours: WeekHours | null; serverNow: number; className?: string; size?: "sm" | "lg" }) {
  const t = useTranslations("offices");
  const locale = useLocale();
  const now = useNow(serverNow);
  const base = cn("inline-flex flex-wrap items-center gap-x-1.5 rounded-pill font-bold", size === "lg" ? "px-4 py-2 text-base" : "px-2.5 py-1 text-xs", className);
  if (!hours) return <span className={cn(base, "bg-bg-2 text-fg-2")}>{t("openState.noHours")}</span>;
  const s = openState(hours, new Date(now));
  const time = (v: string) => formatTime(v, locale);
  const dot = (c: string) => <span aria-hidden className={cn("size-2 rounded-full", c)} />;
  if (s.state === "open")
    return (
      <span className={cn(base, "bg-[#DCFCE7] text-sold dark:bg-sold/25 dark:text-[#86efac]")}>
        {dot("bg-sold motion-safe:animate-pulse")} {t("openState.open")} <span className="font-medium">· {t("openState.closesAt", { time: time(s.closesAt) })}</span>
      </span>
    );
  if (s.state === "break")
    return (
      <span className={cn(base, "bg-yellow-100 text-navy-900")}>
        {dot("bg-yellow-500")} {t("openState.break")} <span className="font-medium">· {t("openState.reopensAt", { time: time(s.reopensAt) })}</span>
      </span>
    );
  const today = ethiopiaClock(new Date(now)).day;
  const when =
    s.opensAt == null || s.nextDay == null
      ? null
      : s.nextDay === today
        ? t("openState.opensToday", { time: time(s.opensAt) })
        : t("openState.opensDay", { day: t(`day.${s.nextDay}` as "day.0"), time: time(s.opensAt) });
  return (
    <span className={cn(base, "bg-red-50 text-error dark:bg-error/25 dark:text-red-200")}>
      {dot("bg-error")} {t("openState.closed")} {when && <span className="font-medium">· {when}</span>}
    </span>
  );
}

/** "Now in Sodo: Monday, 9:12 AM" (Ethiopian clock in Amharic). */
export function SodoClock({ serverNow }: { serverNow: number }) {
  const t = useTranslations("offices");
  const locale = useLocale();
  const now = useNow(serverNow);
  const { day, minutes } = ethiopiaClock(new Date(now));
  const hhmm = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  return <span>{t("nowInSodo", { day: t(`day.${day}` as "day.0"), time: formatTime(hhmm, locale) })}</span>;
}
