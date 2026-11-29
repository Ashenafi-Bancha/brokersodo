import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Clock, Landmark, Lightbulb } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/misc";
import { FilterBar } from "@/components/jobs/filter-bar";
import { OfficeCard } from "@/components/offices/office-card";
import { SodoClock } from "@/components/offices/open-badge";
import { ScopedIntl } from "@/components/scoped-intl";
import { OFFICE_CATEGORIES, hasHours, openState, parseHours } from "@/lib/offices";
import { alternates, localePath } from "@/lib/seo";
import { cn, localized } from "@/lib/utils";
import { getOfficeCategoryCounts, getOfficeCount, parseOfficeFilters, searchOffices } from "@/server/queries/offices";
import { getAreas } from "@/server/queries/public";

type SP = Promise<Record<string, string | string[] | undefined>>;

export const dynamic = "force-dynamic";

export async function generateMetadata({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: SP }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "offices" });
  const f = parseOfficeFilters(await searchParams);
  return {
    title: t("title"),
    description: t("subtitle"),
    alternates: alternates(locale, "/offices"),
    robots: f.q || f.area || f.open ? { index: false, follow: true } : undefined,
  };
}

export default async function OfficesPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: SP }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const f = parseOfficeFilters(await searchParams);
  const [t, areas, found, total, counts] = await Promise.all([getTranslations("offices"), getAreas(), searchOffices(f), getOfficeCount(), getOfficeCategoryCounts()]);
  const now = Date.now();
  const offices = f.open ? found.filter((o) => hasHours(o.hours) && openState(parseHours(o.hours), new Date(now)).state === "open") : found;
  const href = (p: { category?: string; open?: boolean }) => {
    const q = new URLSearchParams(Object.entries({ q: f.q, area: f.area, category: p.category, open: p.open ? "1" : undefined }).filter((e): e is [string, string] => !!e[1]));
    return q.toString() ? `/offices?${q}` : "/offices";
  };
  const chip = (active: boolean) => cn("inline-flex min-h-10 items-center gap-1.5 rounded-pill px-4 text-sm font-bold", active ? "bg-red-500 text-white" : "bg-surface text-fg shadow-card");
  // With no filter, the directory is shown grouped by office type.
  const grouped = !f.q && !f.category && !f.area && !f.open;
  const groups = OFFICE_CATEGORIES.map((c) => ({ c, list: offices.filter((o) => o.category === c) })).filter((g) => g.list.length);

  return (
    <ScopedIntl namespaces={["offices"]}>
      <section className="relative overflow-hidden border-b border-line bg-bg">
        <div aria-hidden className="absolute inset-0 bg-pattern" />
        <Container className="relative py-10 sm:py-14">
          <p className="inline-flex items-center gap-2 rounded-pill bg-yellow-100 px-3 py-1 text-sm font-bold text-navy-900">
            <Landmark className="size-4" aria-hidden /> {t("resultCount", { count: total })}
          </p>
          <h1 className="mt-3 max-w-3xl font-brand text-h2 text-fg">{t("title")}</h1>
          <p className="mt-3 max-w-2xl text-lg text-fg-2">{t("subtitle")}</p>
          <p className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-fg-2">
            <Clock className="size-4 text-primary" aria-hidden /> <SodoClock serverNow={now} />
          </p>
        </Container>
        <div aria-hidden className="relative h-2 bg-brand-gradient" />
      </section>

      <Container className="py-8 sm:py-10">
        <nav aria-label={t("filterCategory")} className="-mx-4 mb-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <ul className="flex min-w-max gap-2">
            <li>
              <Link prefetch={false} href={href({ category: f.category, open: !f.open })} aria-pressed={!!f.open} className={cn(chip(!!f.open), !f.open && "text-sold")}>
                <span aria-hidden className="size-2 rounded-full bg-current" /> {t("openNowFilter")}
              </Link>
            </li>
            <li>
              <Link prefetch={false} href={href({ open: f.open })} aria-current={!f.category ? "page" : undefined} className={chip(!f.category)}>
                {t("allCategories")}
              </Link>
            </li>
            {OFFICE_CATEGORIES.filter((c) => counts[c] > 0 || c === f.category).map((c) => (
              <li key={c}>
                <Link prefetch={false} href={href({ category: c, open: f.open })} aria-current={f.category === c ? "page" : undefined} className={chip(f.category === c)}>
                  {t(`category.${c}` as "category.OTHER")} <span className="opacity-70">{counts[c]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <FilterBar
          action={localePath(locale, "/offices")}
          clearHref="/offices"
          submitLabel={t("search")}
          clearLabel={t("clear")}
          keep={{ category: f.category, open: f.open ? "1" : undefined }}
          search={{ name: "q", label: t("searchLabel"), placeholder: t("searchPlaceholder"), value: f.q }}
          fields={[{ name: "area", label: t("filterArea"), anyLabel: t("anyArea"), value: f.area, options: areas.map((a) => ({ value: a.slug, label: localized(a, "name", locale) })) }]}
        />

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0">
            {offices.length === 0 ? (
              <div className="rounded-card bg-surface p-8 text-center shadow-card">
                <Landmark className="mx-auto size-12 text-line-strong" aria-hidden />
                <p className="mt-3 text-xl font-bold text-fg">{total === 0 ? t("emptyTitle") : t("noResultsTitle")}</p>
                <p className="mx-auto mt-2 max-w-md text-fg-2">{total === 0 ? t("emptyBody") : t("noResultsBody")}</p>
              </div>
            ) : grouped ? (
              groups.map((g) => (
                <section key={g.c} aria-labelledby={`cat-${g.c}`} className="mb-8">
                  <h2 id={`cat-${g.c}`} className="mb-3 flex items-baseline justify-between gap-2 font-brand text-h3 text-fg">
                    {t(`category.${g.c}` as "category.OTHER")}
                    <span className="font-sans text-sm font-semibold text-muted">{g.list.length}</span>
                  </h2>
                  <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {g.list.map((o) => (
                      <li key={o.id}>
                        <OfficeCard office={o} serverNow={now} />
                      </li>
                    ))}
                  </ul>
                </section>
              ))
            ) : (
              <>
                <h2 className="mb-4 font-semibold text-fg-2" aria-live="polite">
                  {t("resultCount", { count: offices.length })}
                </h2>
                <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {offices.map((o) => (
                    <li key={o.id}>
                      <OfficeCard office={o} serverNow={now} />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
          <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
            <section className="rounded-card bg-yellow-100 p-5 text-navy-900">
              <h2 className="flex items-center gap-2 font-bold">
                <Lightbulb className="size-5" aria-hidden /> {t("tipsTitle")}
              </h2>
              <ul className="mt-3 list-disc space-y-2 ps-5 text-sm">
                <li>{t("tip1")}</li>
                <li>{t("tip2")}</li>
                <li>{t("tip3")}</li>
                <li>{t("hoursTip")}</li>
              </ul>
            </section>
            <p className="text-xs text-muted">{t("disclaimer")}</p>
          </aside>
        </div>
      </Container>
    </ScopedIntl>
  );
}
