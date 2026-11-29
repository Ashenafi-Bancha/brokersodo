"use server";
import { db } from "@/lib/db";
import { slugify } from "@/lib/utils";
import { officeSchema } from "@/lib/validators/offices";
import { adminAction, logActivity, revalidatePublic, type ActionResult } from "./_helpers";

async function uniqueSlug(name: string, exceptId: string | null) {
  const base = slugify(name) || "office";
  for (let n = 1; n < 50; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    const taken = await db.govOffice.findFirst({ where: { slug, ...(exceptId ? { NOT: { id: exceptId } } : {}) }, select: { id: true } });
    if (!taken) return slug;
  }
  return `${base}-${Date.now().toString(36)}`;
}

/** Create or update an office with its services (services are replaced as a whole, in the order given). */
export async function saveOfficeAction(id: string | null, input: unknown): Promise<ActionResult<{ id: string; slug: string }>> {
  return adminAction(["ADMIN", "BROKER"], async (session) => {
    const d = officeSchema.parse(input);
    const { services, markVerified, ...fields } = d;
    if (fields.areaId && !(await db.area.findUnique({ where: { id: fields.areaId }, select: { id: true } }))) fields.areaId = null;
    const before = id ? await db.govOffice.findUnique({ where: { id }, select: { nameEn: true, slug: true } }) : null;
    if (id && !before) return { ok: false, error: "Office not found" };
    // Keep the address (slug) stable once published; only a new office gets a fresh one.
    const slug = before?.slug ?? (await uniqueSlug(fields.nameEn, null));
    const data = {
      ...fields,
      phones: [...new Set(fields.phones)],
      ...(markVerified ? { verifiedAt: new Date() } : {}),
    };
    const svc = services.map((s, i) => ({ ...s, sortOrder: i }));
    const office = await db.$transaction(async (tx) => {
      const o = id ? await tx.govOffice.update({ where: { id }, data }) : await tx.govOffice.create({ data: { ...data, slug } });
      await tx.govService.deleteMany({ where: { officeId: o.id } });
      if (svc.length) await tx.govService.createMany({ data: svc.map((s) => ({ ...s, officeId: o.id })) });
      return o;
    });
    await logActivity(session, id ? "update" : "create", "GovOffice", office.id, `${id ? "Updated" : "Added"} office ${office.nameEn}`);
    revalidatePublic();
    return { ok: true, data: { id: office.id, slug: office.slug }, message: id ? "Office saved" : "Office added" };
  });
}

export async function setOfficeActiveAction(id: string, isActive: boolean): Promise<ActionResult> {
  return adminAction(["ADMIN", "BROKER"], async (session) => {
    const o = await db.govOffice.update({ where: { id }, data: { isActive: !!isActive }, select: { nameEn: true } });
    await logActivity(session, "update", "GovOffice", id, `${o.nameEn} ${isActive ? "shown" : "hidden"}`);
    revalidatePublic();
    return { ok: true, message: isActive ? "Office is visible" : "Office hidden" };
  });
}

/** Admin only. */
export async function deleteOfficeAction(id: string): Promise<ActionResult> {
  return adminAction(["ADMIN"], async (session) => {
    const o = await db.govOffice.delete({ where: { id }, select: { nameEn: true } });
    await logActivity(session, "delete", "GovOffice", id, `Deleted office ${o.nameEn}`);
    revalidatePublic();
    return { ok: true, message: "Office deleted" };
  });
}

export async function resolveOfficeReportAction(id: string, resolved: boolean): Promise<ActionResult> {
  return adminAction(["ADMIN", "BROKER"], async (session) => {
    const r = await db.govOfficeReport.update({ where: { id }, data: { resolved: !!resolved }, select: { office: { select: { nameEn: true } } } });
    await logActivity(session, "update", "GovOfficeReport", id, `Correction for ${r.office.nameEn} ${resolved ? "resolved" : "reopened"}`);
    return { ok: true, message: resolved ? "Marked as done" : "Reopened" };
  });
}
