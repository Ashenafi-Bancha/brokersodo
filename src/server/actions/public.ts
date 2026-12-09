"use server";
import { db } from "@/lib/db";
import { clientFingerprint, rateLimit } from "@/lib/rate-limit";
import { storeImage, trustedPhoto, UploadError, type StoredImage } from "@/lib/storage";
import { createVideoUpload, verifiedVideo, type VideoTicket } from "@/lib/storage/video";
import { sendNotice } from "@/lib/email/notify";
import { formatETB } from "@/lib/format";
import { contactSchema, inquirySchema, submissionSchema, wantedSchema, wantedResponseSchema } from "@/lib/validators/public-forms";
import { parseAttributeSchema, validateAttributes } from "@/lib/validators/attribute-schema";
import type { Prisma } from "@prisma/client";

/** Error codes are message keys under `form.errors` so the client can translate them. */
export type PublicActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; error: "invalid" | "rateLimited" | "generic" | string; fieldErrors?: Record<string, string[] | undefined> };

function fieldErrors(issues: { path: (string | number)[]; message: string }[]) {
  const out: Record<string, string[]> = {};
  for (const i of issues) {
    const k = String(i.path[0] ?? "_");
    (out[k] ??= []).push(i.message);
  }
  return out;
}

async function limited(kind: string, limit: number, windowSec: number) {
  const fp = await clientFingerprint();
  return !(await rateLimit(`${kind}:${fp}`, limit, windowSec)).ok;
}

/** Silently "succeed" for bots that fill the honeypot (don't tell them they were caught). */
const botOk = { ok: true as const };

export async function createInquiryAction(input: unknown): Promise<PublicActionResult<{ ref?: string }>> {
  const parsed = inquirySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid", fieldErrors: fieldErrors(parsed.error.issues) };
  if (parsed.data.website) return botOk;
  if (await limited("inquiry", 6, 60 * 10)) return { ok: false, error: "rateLimited" };
  try {
    let ref: string | undefined;
    let listingId: string | null = null;
    let brokerId: string | null = null;
    let listing: { title: string; slug: string } | null = null;
    if (parsed.data.listingId) {
      const l = await db.listing.findFirst({
        where: { id: parsed.data.listingId, status: { in: ["PUBLISHED", "UNDER_NEGOTIATION", "RESERVED", "SOLD", "RENTED"] } },
        select: { id: true, refCode: true, titleEn: true, slug: true, assignedBrokerId: true },
      });
      if (l) {
        listingId = l.id;
        ref = l.refCode;
        brokerId = l.assignedBrokerId;
        listing = { title: l.titleEn, slug: l.slug };
      }
    }
    await db.inquiry.create({
      data: {
        listingId,
        name: parsed.data.name,
        phone: parsed.data.phone,
        email: parsed.data.email,
        message: parsed.data.message || null,
        preferredContact: parsed.data.preferredContact,
        source: parsed.data.source,
        assignedBrokerId: brokerId,
      },
    });
    sendNotice({
      event: "inquiry",
      person: { name: parsed.data.name, phone: parsed.data.phone, email: parsed.data.email },
      ref,
      details: { ref, title: listing?.title, message: parsed.data.message, contactBy: parsed.data.preferredContact },
      userPath: listing ? `/listings/${listing.slug}` : undefined,
    });
    return { ok: true, data: { ref } };
  } catch (e) {
    console.error("[inquiry]", e);
    return { ok: false, error: "generic" };
  }
}

export async function createContactMessageAction(input: unknown): Promise<PublicActionResult> {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid", fieldErrors: fieldErrors(parsed.error.issues) };
  if (parsed.data.website) return botOk;
  if (await limited("contact", 5, 60 * 10)) return { ok: false, error: "rateLimited" };
  try {
    await db.inquiry.create({
      data: {
        name: parsed.data.name,
        phone: parsed.data.phone,
        email: parsed.data.email,
        message: parsed.data.message,
        preferredContact: parsed.data.preferredContact,
        source: "contact",
      },
    });
    sendNotice({
      event: "contact",
      person: { name: parsed.data.name, phone: parsed.data.phone, email: parsed.data.email },
      details: { message: parsed.data.message, contactBy: parsed.data.preferredContact },
    });
    return { ok: true };
  } catch (e) {
    console.error("[contact]", e);
    return { ok: false, error: "generic" };
  }
}

export async function createWantedAction(input: unknown): Promise<PublicActionResult> {
  const parsed = wantedSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid", fieldErrors: fieldErrors(parsed.error.issues) };
  if (parsed.data.website) return botOk;
  if (await limited("wanted", 4, 60 * 30)) return { ok: false, error: "rateLimited" };
  const d = parsed.data;
  try {
    const [cat, area] = await Promise.all([
      d.categoryId ? db.category.findUnique({ where: { id: d.categoryId }, select: { id: true, nameEn: true } }) : null,
      d.areaId ? db.area.findUnique({ where: { id: d.areaId }, select: { id: true, nameEn: true } }) : null,
    ]);
    await db.wantedRequest.create({
      data: {
        name: d.name,
        phone: d.phone,
        email: d.email,
        categoryId: cat?.id ?? null,
        dealType: d.dealType,
        description: d.description,
        budgetMin: d.budgetMin,
        budgetMax: d.budgetMax,
        areaId: area?.id ?? null,
      },
    });
    sendNotice({
      event: "wanted",
      person: { name: d.name, phone: d.phone, email: d.email },
      details: {
        category: cat?.nameEn,
        deal: d.dealType === "RENT" ? "Rent" : "Buy",
        budget: budgetText(d.budgetMin, d.budgetMax),
        area: area?.nameEn,
        message: d.description,
      },
    });
    return { ok: true };
  } catch (e) {
    console.error("[wanted]", e);
    return { ok: false, error: "generic" };
  }
}

/** Step 3 of /sell: upload one (already client-compressed) photo. */
export async function uploadSubmissionPhotoAction(formData: FormData): Promise<PublicActionResult<StoredImage>> {
  if (await limited("upload", 30, 60 * 30)) return { ok: false, error: "rateLimited" };
  const file = formData.get("file");
  if (!(file instanceof File)) return { ok: false, error: "invalid" };
  try {
    const stored = await storeImage(file, "submissions");
    return { ok: true, data: stored };
  } catch (e) {
    if (e instanceof UploadError) return { ok: false, error: e.message };
    console.error("[upload]", e);
    return { ok: false, error: "generic" };
  }
}

/** A one-time link to upload one optional property video (max 50 MB) straight to storage. */
export async function requestVideoUploadAction(input: { type?: unknown; size?: unknown }): Promise<PublicActionResult<VideoTicket>> {
  if (await limited("video", 6, 60 * 60)) return { ok: false, error: "rateLimited" };
  try {
    return { ok: true, data: await createVideoUpload(String(input?.type ?? ""), Number(input?.size)) };
  } catch {
    return { ok: false, error: "invalid" };
  }
}

export async function createSubmissionAction(input: unknown): Promise<PublicActionResult> {
  const parsed = submissionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid", fieldErrors: fieldErrors(parsed.error.issues) };
  if (parsed.data.website) return botOk;
  if (await limited("submission", 4, 60 * 30)) return { ok: false, error: "rateLimited" };
  const d = parsed.data;
  try {
    const cat = await db.category.findFirst({ where: { id: d.categoryId, isActive: true }, select: { id: true, nameEn: true, attributeSchema: true } });
    if (!cat) return { ok: false, error: "invalid", fieldErrors: { categoryId: ["category.required"] } };
    // Public submissions: keep only values that match the schema (don't enforce "required").
    const fields = parseAttributeSchema(cat.attributeSchema).map((f) => ({ ...f, required: false }));
    const attrs = validateAttributes(fields, d.attributes);
    const area = d.areaId ? await db.area.findUnique({ where: { id: d.areaId }, select: { id: true, nameEn: true } }) : null;
    // Only accept photos our own storage produced.
    const photos = d.photos.map(trustedPhoto).filter((p) => p !== null);
    await db.propertySubmission.create({
      data: {
        name: d.name,
        phone: d.phone,
        email: d.email,
        categoryId: cat.id,
        dealType: d.dealType,
        rentPeriod: d.rentPeriod,
        title: d.title,
        details: d.details || null,
        attributes: (attrs.ok ? attrs.data : {}) as Prisma.InputJsonValue,
        expectedPrice: d.expectedPrice,
        areaId: area?.id ?? null,
        photos: photos as unknown as Prisma.InputJsonValue,
        // Only a finished upload in our storage, checked for size and type.
        videoFile: await verifiedVideo(d.videoFile),
        isNegotiable: d.isNegotiable,
      },
    });
    sendNotice({
      event: "submission",
      person: { name: d.name, phone: d.phone, email: d.email },
      ref: d.title,
      details: {
        title: d.title,
        category: cat.nameEn,
        deal: d.dealType === "RENT" ? "Rent" : "Sale",
        price: d.expectedPrice != null ? formatETB(d.expectedPrice) + (d.isNegotiable ? " (negotiable)" : "") : null,
        area: area?.nameEn,
      },
    });
    return { ok: true };
  } catch (e) {
    console.error("[submission]", e);
    return { ok: false, error: "generic" };
  }
}

/** An owner says "I have this" on a public Wanted post. Goes to staff, never to the buyer directly. */
export async function createWantedResponseAction(input: unknown): Promise<PublicActionResult> {
  const parsed = wantedResponseSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid", fieldErrors: fieldErrors(parsed.error.issues) };
  const d = parsed.data;
  if (d.website) return botOk;
  if (await limited("wanted-response", 6, 60 * 30)) return { ok: false, error: "rateLimited" };
  try {
    const w = await db.wantedRequest.findFirst({ where: { id: d.wantedId, isPublic: true, status: "OPEN" }, select: { id: true } });
    if (!w) return { ok: false, error: "generic" };
    await db.wantedResponse.create({ data: { wantedId: w.id, name: d.name, phone: d.phone, email: d.email, message: d.message || null } });
    sendNotice({ event: "wantedResponse", person: { name: d.name, phone: d.phone, email: d.email }, details: { message: d.message } });
    return { ok: true };
  } catch (e) {
    console.error("[wanted response]", e);
    return { ok: false, error: "generic" };
  }
}

function budgetText(min: number | null, max: number | null): string | null {
  if (min == null && max == null) return null;
  if (min != null && max != null) return `${formatETB(min)} – ${formatETB(max)}`;
  return min != null ? `from ${formatETB(min)}` : `up to ${formatETB(max)}`;
}
