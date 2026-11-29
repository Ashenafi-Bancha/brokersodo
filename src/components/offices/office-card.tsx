import { useLocale, useTranslations } from "next-intl";
import { Landmark, MapPin, Phone, Star } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { hasHours, parseHours, telHref } from "@/lib/offices";
import { cn, localized } from "@/lib/utils";
import type { OfficeCard as OfficeCardData } from "@/server/queries/offices";
import { OpenBadge } from "./open-badge";

export function OfficeCard({ office, serverNow, className }: { office: OfficeCardData; serverNow: number; className?: string }) {
  const t = useTranslations("offices");
  const locale = useLocale();
  const area = office.area ? localized(office.area, "name", locale) : null;
  const address = localized(office, "address", locale);
  const phone = office.phones[0];
  return (
    <article
      data-reveal
      className={cn(
        "group relative flex h-full flex-col gap-3 rounded-card bg-surface p-4 shadow-card transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-pop focus-within:shadow-pop motion-reduce:hover:translate-y-0",
        office.featured && "outline-3 outline-yellow-500",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-btn bg-yellow-100 text-navy-900" aria-hidden>
          <Landmark className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-primary">{t(`category.${office.category}` as "category.OTHER")}</p>
          <h3 className="font-bold leading-snug text-fg">
            <Link prefetch={false} href={`/offices/${office.slug}`} className="after:absolute after:inset-0 hover:text-primary">
              {localized(office, "name", locale)}
            </Link>
          </h3>
        </div>
        {office.featured && (
          <Badge variant="featured" className="shrink-0">
            <Star className="size-3 fill-current" aria-hidden /> {t("featured")}
          </Badge>
        )}
      </div>
      <OpenBadge hours={hasHours(office.hours) ? parseHours(office.hours) : null} serverNow={serverNow} className="self-start" />
      <p className="flex items-start gap-1.5 text-sm text-fg-2">
        <MapPin className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
        <span className="line-clamp-2">{[address, area ?? "Wolaita Sodo"].filter(Boolean).join(", ")}</span>
      </p>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-sm">
        <span className="text-muted">{t("servicesCount", { count: office._count.services })}</span>
        {phone && (
          <a href={telHref(phone)} className="relative z-10 inline-flex min-h-9 items-center gap-1.5 rounded-pill bg-red-500 px-3 font-bold text-white hover:bg-red-600">
            <Phone className="size-4" aria-hidden /> {phone}
          </a>
        )}
      </div>
    </article>
  );
}
