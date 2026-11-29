import "server-only";
import { cache } from "react";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { OFFICE_CATEGORIES, isOfficeCategory } from "@/lib/offices";

const officeCardSelect = {
  id: true,
  slug: true,
  nameEn: true,
  nameAm: true,
  category: true,
  phones: true,
  addressEn: true,
  addressAm: true,
  hours: true,
  featured: true,
  lat: true,
  lng: true,
  area: { select: { slug: true, nameEn: true, nameAm: true } },
  _count: { select: { services: true } },
} satisfies Prisma.GovOfficeSelect;
export type OfficeCard = Prisma.GovOfficeGetPayload<{ select: typeof officeCardSelect }>;

export type OfficeFilters = { q?: string; category?: string; area?: string; open?: boolean };

export function parseOfficeFilters(sp: Record<string, string | string[] | undefined>): OfficeFilters {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : undefined);
  return {
    q: one("q")?.slice(0, 80) || undefined,
    category: isOfficeCategory(one("category")) ? one("category") : undefined,
    area: one("area")?.slice(0, 60) || undefined,
    open: one("open") === "1" || undefined,
  };
}

/** The directory is small (hundreds at most), so it is returned whole; "open now" is filtered by the page. */
export async function searchOffices(f: OfficeFilters) {
  const and: Prisma.GovOfficeWhereInput[] = [{ isActive: true }];
  if (f.category) and.push({ category: f.category });
  if (f.area) and.push({ area: { slug: f.area } });
  if (f.q) {
    const q = f.q;
    const has = { contains: q, mode: "insensitive" as const };
    and.push({
      OR: [
        { nameEn: has },
        { nameAm: has },
        { descriptionEn: has },
        { descriptionAm: has },
        { addressEn: has },
        { addressAm: has },
        { services: { some: { OR: [{ nameEn: has }, { nameAm: has }, { requirements: has }] } } },
      ],
    });
  }
  return db.govOffice.findMany({ where: { AND: and }, select: officeCardSelect, orderBy: [{ featured: "desc" }, { nameEn: "asc" }], take: 500 });
}

export const getOfficeCategoryCounts = cache(async () => {
  const rows = await db.govOffice.groupBy({ by: ["category"], where: { isActive: true }, _count: { _all: true } });
  return Object.fromEntries(OFFICE_CATEGORIES.map((c) => [c, rows.find((r) => r.category === c)?._count._all ?? 0])) as Record<string, number>;
});

export const getOfficeCount = cache(async () => db.govOffice.count({ where: { isActive: true } }));

export const getOfficeBySlug = cache(async (slug: string) =>
  db.govOffice.findFirst({
    where: { slug, isActive: true },
    select: {
      id: true,
      slug: true,
      nameEn: true,
      nameAm: true,
      category: true,
      descriptionEn: true,
      descriptionAm: true,
      phones: true,
      email: true,
      website: true,
      addressEn: true,
      addressAm: true,
      lat: true,
      lng: true,
      hours: true,
      hoursNoteEn: true,
      hoursNoteAm: true,
      verifiedAt: true,
      updatedAt: true,
      area: { select: { slug: true, nameEn: true, nameAm: true } },
      services: { orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }], select: { id: true, nameEn: true, nameAm: true, requirements: true, fee: true, duration: true } },
    },
  }),
);

/** Other offices of the same kind, for "related" links. */
export async function getRelatedOffices(id: string, category: string, limit = 4) {
  return db.govOffice.findMany({ where: { isActive: true, category, NOT: { id } }, select: officeCardSelect, orderBy: [{ featured: "desc" }, { nameEn: "asc" }], take: limit });
}

export async function getSitemapOffices() {
  return db.govOffice.findMany({ where: { isActive: true }, select: { slug: true, updatedAt: true }, take: 5000 });
}
