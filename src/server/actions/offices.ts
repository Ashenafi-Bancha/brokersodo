"use server";
import { db } from "@/lib/db";
import { sendNotice } from "@/lib/email/notify";
import { clientFingerprint, rateLimit } from "@/lib/rate-limit";
import { officeReportSchema } from "@/lib/validators/offices";
import type { PublicActionResult } from "./public";

/** A visitor reports wrong or old information on an office page. Staff see it in /admin/offices. */
export async function reportOfficeAction(input: unknown): Promise<PublicActionResult> {
  const parsed = officeReportSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const i of parsed.error.issues) (fieldErrors[String(i.path[0] ?? "_")] ??= []).push(i.message);
    return { ok: false, error: "invalid", fieldErrors };
  }
  const d = parsed.data;
  if (d.website) return { ok: true };
  const fp = await clientFingerprint();
  if (!(await rateLimit(`office-report:${fp}`, 5, 60 * 30)).ok) return { ok: false, error: "rateLimited" };
  try {
    const office = await db.govOffice.findFirst({ where: { id: d.officeId, isActive: true }, select: { id: true, nameEn: true } });
    if (!office) return { ok: false, error: "generic" };
    await db.govOfficeReport.create({ data: { officeId: office.id, message: d.message, name: d.name ?? null, phone: d.phone ?? null, email: d.email } });
    sendNotice({
      event: "officeReport",
      person: { name: d.name ?? "", phone: d.phone, email: d.email },
      ref: office.nameEn,
      details: { office: office.nameEn, message: d.message },
    });
    return { ok: true };
  } catch (e) {
    console.error("[office report]", e);
    return { ok: false, error: "generic" };
  }
}
