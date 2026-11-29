import "server-only";
import { db } from "@/lib/db";
import { hasHours, parseHours } from "@/lib/offices";
import { emptyOffice, type OfficeDraft } from "@/lib/offices";
import en from "../../../../../../messages/en.json";

export const categoryLabels = (en as unknown as { offices: { category: Record<string, string> } }).offices.category;

export async function adminAreas() {
  const areas = await db.area.findMany({ orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }], select: { id: true, nameEn: true } });
  return areas.map((a) => ({ id: a.id, name: a.nameEn }));
}

/** An office as the editor's starting values. */
export async function officeDraft(id: string) {
  const o = await db.govOffice.findUnique({ where: { id }, include: { services: { orderBy: [{ sortOrder: "asc" }] } } });
  if (!o) return null;
  const draft: OfficeDraft = {
    ...emptyOffice(),
    nameEn: o.nameEn,
    nameAm: o.nameAm ?? "",
    category: o.category,
    descriptionEn: o.descriptionEn,
    descriptionAm: o.descriptionAm ?? "",
    phones: o.phones,
    email: o.email ?? "",
    website: o.website ?? "",
    addressEn: o.addressEn ?? "",
    addressAm: o.addressAm ?? "",
    areaId: o.areaId ?? "",
    lat: o.lat,
    lng: o.lng,
    hours: hasHours(o.hours) ? parseHours(o.hours) : emptyOffice().hours,
    hoursNoteEn: o.hoursNoteEn ?? "",
    hoursNoteAm: o.hoursNoteAm ?? "",
    isActive: o.isActive,
    featured: o.featured,
    services: o.services.map((s) => ({ nameEn: s.nameEn, nameAm: s.nameAm ?? "", requirements: s.requirements ?? "", fee: s.fee ?? "", duration: s.duration ?? "" })),
  };
  return { office: o, draft };
}
