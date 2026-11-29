import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeft, BadgeCheck, Clock, ExternalLink, FileText, Globe, Hourglass, Landmark, Mail, MapPin, Navigation, Phone, Wallet } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/misc";
import { StaticMap } from "@/components/listings/map-lazy";
import { OfficeCard } from "@/components/offices/office-card";
import { OpenBadge } from "@/components/offices/open-badge";
import { OfficeReportForm } from "@/components/offices/report-form";
import { ScopedIntl } from "@/components/scoped-intl";
import { formatDate } from "@/lib/format";
import { ethiopiaClock, formatTime, hasHours, openingHoursSpec, parseHours, telHref } from "@/lib/offices";
import { alternates, jsonLdScript } from "@/lib/seo";
import { cn, localized, siteUrl } from "@/lib/utils";
import { getOfficeBySlug, getRelatedOffices } from "@/server/queries/offices";

export const revalidate = 300;

type Params = Promise<{ locale: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  const o = await getOfficeBySlug(slug);
  if (!o) return {};
  const t = await getTranslations({ locale, namespace: "offices" });
  const name = localized(o, "name", locale);
  const cat = t(`category.${o.category}` as "category.OTHER");
  const desc = localized(o, "description", locale) || `${name}: ${t("services")}, ${t("hours")}, ${t("contact")}. Wolaita Sodo.`;
  return { title: `${name} · ${cat}`, description: desc.slice(0, 160), alternates: alternates(locale, `/offices/${o.slug}`) };
}

export default async function OfficePage({ params }: { params: Params }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const o = await getOfficeBySlug(slug);
  if (!o) notFound();
  const [t, related] = await Promise.all([getTranslations("offices"), getRelatedOffices(o.id, o.category)]);
  const now = Date.now();
  const hours = hasHours(o.hours) ? parseHours(o.hours) : null;
  const today = ethiopiaClock(new Date(now)).day;
  const name = localized(o, "name", locale);
  const otherName = locale === "am" ? (o.nameAm ? o.nameEn : null) : o.nameAm;
  const description = localized(o, "description", locale);
  const address = localized(o, "address", locale);
  const area = o.area ? localized(o.area, "name", locale) : null;
  const fullAddress = [address, area, "Wolaita Sodo"].filter(Boolean).join(", ");
  const hoursNote = localized(o, "hoursNote", locale);
  const hasPin = o.lat != null && o.lng != null;
  const mapsQuery = hasPin ? `${o.lat},${o.lng}` : `${o.nameEn}, ${o.addressEn ?? ""} Wolaita Sodo`;
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(mapsQuery)}`;
  const openMaps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsQuery)}`;
  const time = (v: string) => formatTime(v, locale);

  const ld = {
    "@context": "https://schema.org",
    "@type": o.category === "POLICE" ? "PoliceStation" : o.category === "COURT" ? "Courthouse" : o.category === "POSTAL" ? "PostOffice" : "GovernmentOffice",
    name: o.nameEn,
    ...(o.nameAm ? { alternateName: o.nameAm } : {}),
    description: o.descriptionEn || undefined,
    url: siteUrl(`${locale === "am" ? "/am" : ""}/offices/${o.slug}`),
    telephone: o.phones[0],
    email: o.email ?? undefined,
    sameAs: o.website ?? undefined,
    address: { "@type": "PostalAddress", streetAddress: o.addressEn || undefined, addressLocality: o.area?.nameEn ?? "Wolaita Sodo", addressRegion: "South Ethiopia", addressCountry: "ET" },
    ...(hasPin ? { geo: { "@type": "GeoCoordinates", latitude: o.lat, longitude: o.lng } } : {}),
    ...(hours ? { openingHoursSpecification: openingHoursSpec(hours) } : {}),
    ...(o.services.length ? { hasOfferCatalog: { "@type": "OfferCatalog", name: "Services", itemListElement: o.services.map((s) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: s.nameEn } })) } } : {}),
  };

  return (
    <ScopedIntl namespaces={["offices", "form"]}>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(ld)} />
      <section className="relative overflow-hidden border-b border-line bg-bg">
        <div aria-hidden className="absolute inset-0 bg-pattern" />
        <Container className="relative py-8 sm:py-12">
          <Link prefetch={false} href="/offices" className="inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline">
            <ArrowLeft className="size-4" /> {t("back")}
          </Link>
          <div className="mt-4 flex items-start gap-4">
            <span className="hidden size-16 shrink-0 place-items-center rounded-card bg-yellow-500 text-navy-900 shadow-card sm:grid" aria-hidden>
              <Landmark className="size-9" />
            </span>
            <div className="min-w-0">
              <Link prefetch={false} href={`/offices?category=${o.category}`} className="text-sm font-bold text-primary hover:underline">
                {t(`category.${o.category}` as "category.OTHER")}
              </Link>
              <h1 className="font-brand text-h2 text-fg">{name}</h1>
              {otherName && (
                <p className="mt-1 text-lg text-fg-2" lang={locale === "am" ? "en" : "am"}>
                  {otherName}
                </p>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <OpenBadge hours={hours} serverNow={now} size="lg" />
                {o.verifiedAt && (
                  <span className="inline-flex items-center gap-1 text-sm font-semibold text-fg-2">
                    <BadgeCheck className="size-4 text-sold" aria-hidden /> {t("verified", { date: formatDate(o.verifiedAt, locale) })}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            {o.phones[0] && (
              <Button asChild variant="call">
                <a href={telHref(o.phones[0])}>
                  <Phone /> {t("call")} {o.phones[0]}
                </a>
              </Button>
            )}
            <Button asChild variant="secondary">
              <a href={directions} target="_blank" rel="noopener noreferrer">
                <Navigation /> {t("directions")}
              </a>
            </Button>
          </div>
        </Container>
        <div aria-hidden className="relative h-2 bg-brand-gradient" />
      </section>

      <Container className="py-8 sm:py-10">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="flex min-w-0 flex-col gap-8">
            {description && (
              <section aria-labelledby="about">
                <h2 id="about" className="font-brand text-h3 text-fg">
                  {t("about")}
                </h2>
                <p className="mt-2 leading-relaxed whitespace-pre-line text-fg-2">{description}</p>
              </section>
            )}

            <section aria-labelledby="services">
              <h2 id="services" className="font-brand text-h3 text-fg">
                {t("services")} {o.services.length > 0 && <span className="font-sans text-base font-semibold text-muted">({o.services.length})</span>}
              </h2>
              {o.services.length === 0 ? (
                <p className="mt-2 text-fg-2">{t("noServices")}</p>
              ) : (
                <ul className="mt-3 flex flex-col gap-2">
                  {o.services.map((s, i) => {
                    const reqs = (s.requirements ?? "")
                      .split(/\r?\n/)
                      .map((r) => r.replace(/^[-•*\d.)\s]+/, "").trim())
                      .filter(Boolean);
                    const hasDetail = reqs.length > 0 || s.fee || s.duration;
                    const title = localized(s, "name", locale);
                    return (
                      <li key={s.id}>
                        <details className="group rounded-card bg-surface shadow-card [&_summary::-webkit-details-marker]:hidden" open={i === 0 && o.services.length <= 3 ? true : undefined}>
                          <summary className={cn("flex min-h-12 items-center justify-between gap-3 px-4 py-3 font-bold text-fg", hasDetail ? "cursor-pointer" : "cursor-default")}>
                            <span>{title}</span>
                            {hasDetail && <span aria-hidden className="text-xl leading-none text-primary transition-transform group-open:rotate-45">+</span>}
                          </summary>
                          {hasDetail && (
                            <div className="grid gap-3 border-t border-line px-4 py-3 text-sm sm:grid-cols-[1fr_auto]">
                              {reqs.length > 0 && (
                                <div>
                                  <p className="flex items-center gap-1.5 font-bold text-fg">
                                    <FileText className="size-4 text-primary" aria-hidden /> {t("requirements")}
                                  </p>
                                  <ul className="mt-1 list-disc space-y-1 ps-5 text-fg-2">
                                    {reqs.map((r, k) => (
                                      <li key={k}>{r}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                              <dl className="space-y-2 sm:min-w-44">
                                {s.fee && (
                                  <div>
                                    <dt className="flex items-center gap-1.5 font-bold text-fg">
                                      <Wallet className="size-4 text-primary" aria-hidden /> {t("fee")}
                                    </dt>
                                    <dd className="text-fg-2">{s.fee}</dd>
                                  </div>
                                )}
                                {s.duration && (
                                  <div>
                                    <dt className="flex items-center gap-1.5 font-bold text-fg">
                                      <Hourglass className="size-4 text-primary" aria-hidden /> {t("duration")}
                                    </dt>
                                    <dd className="text-fg-2">{s.duration}</dd>
                                  </div>
                                )}
                              </dl>
                            </div>
                          )}
                        </details>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section aria-labelledby="hours" className="rounded-card bg-surface p-5 shadow-card">
              <h2 id="hours" className="flex items-center gap-2 font-brand text-h3 text-fg">
                <Clock className="size-6 text-primary" aria-hidden /> {t("hours")}
              </h2>
              {hours ? (
                <table className="mt-3 w-full text-sm">
                  <tbody>
                    {hours.map((d, i) => (
                      <tr key={i} className={cn("border-b border-line last:border-0", i === today && "bg-yellow-100 font-bold text-navy-900 dark:bg-yellow-500/20 dark:text-fg")}>
                        <th scope="row" className="py-2 ps-2 text-start align-top font-semibold">
                          {t(`day.${i}` as "day.0")}
                          {i === today && <span className="ms-1 text-xs font-bold text-primary">· {t("today")}</span>}
                        </th>
                        <td className="py-2 pe-2 text-end">
                          {d.closed ? (
                            <span className="text-error">{t("closedDay")}</span>
                          ) : (
                            <>
                              <span className="whitespace-nowrap">
                                {time(d.open)} – {time(d.close)}
                              </span>
                              {d.breakStart && d.breakEnd && <span className="block text-xs font-medium text-muted">{t("lunch", { from: time(d.breakStart), to: time(d.breakEnd) })}</span>}
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="mt-2 text-fg-2">{t("openState.noHours")}</p>
              )}
              {hoursNote && <p className="mt-3 rounded-btn bg-bg-2 px-3 py-2 text-sm font-semibold text-fg">{hoursNote}</p>}
              <p className="mt-3 text-xs text-muted">
                {t("timeNote")} {t("hoursTip")}
              </p>
            </section>

            <OfficeReportForm officeId={o.id} />
          </div>

          <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
            <section className="rounded-card bg-surface p-5 shadow-card">
              <h2 className="mb-3 font-bold text-fg">{t("contact")}</h2>
              {o.phones.length > 0 && (
                <div className="grid gap-2">
                  {o.phones.map((p) => (
                    <Button key={p} asChild variant="call" block>
                      <a href={telHref(p)}>
                        <Phone /> {p}
                      </a>
                    </Button>
                  ))}
                </div>
              )}
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex gap-2">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                  <div>
                    <dt className="sr-only">{t("location")}</dt>
                    <dd className="text-fg">{fullAddress}</dd>
                  </div>
                </div>
                {o.email && (
                  <div className="flex gap-2">
                    <Mail className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                    <div>
                      <dt className="sr-only">{t("email")}</dt>
                      <dd>
                        <a href={`mailto:${o.email}`} className="break-all text-primary hover:underline">
                          {o.email}
                        </a>
                      </dd>
                    </div>
                  </div>
                )}
                {o.website && (
                  <div className="flex gap-2">
                    <Globe className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                    <div>
                      <dt className="sr-only">{t("website")}</dt>
                      <dd>
                        <a href={o.website} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-primary hover:underline">
                          {o.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
                        </a>
                      </dd>
                    </div>
                  </div>
                )}
              </dl>
              {hasPin && (
                <div className="mt-4 aspect-[4/3] overflow-hidden rounded-btn">
                  <StaticMap lat={o.lat!} lng={o.lng!} zoom={16} marker label={name} />
                </div>
              )}
              <a href={openMaps} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline">
                {t("openInMaps")} <ExternalLink className="size-3.5" aria-hidden />
              </a>
            </section>
            <p className="text-xs text-muted">
              {t("updated", { date: formatDate(o.updatedAt, locale) })}. {t("disclaimer")}
            </p>
          </aside>
        </div>

        {related.length > 0 && (
          <section aria-labelledby="related" className="mt-12">
            <h2 id="related" className="mb-4 font-brand text-h3 text-fg">
              {t("related")}
            </h2>
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((r) => (
                <li key={r.id}>
                  <OfficeCard office={r} serverNow={now} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </Container>
    </ScopedIntl>
  );
}
