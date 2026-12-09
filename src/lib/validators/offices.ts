import { optionalEmailSchema } from "./common";
import { z } from "zod";
import { OFFICE_CATEGORIES } from "@/lib/offices";

const opt = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => v || null);

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM");

const day = z
  .object({ closed: z.boolean(), open: hhmm, close: hhmm, breakStart: hhmm.nullable().optional().or(z.literal("")), breakEnd: hhmm.nullable().optional().or(z.literal("")) })
  .transform((d) => ({ ...d, breakStart: d.breakStart || null, breakEnd: d.breakEnd || null }))
  .superRefine((d, ctx) => {
    if (d.closed) return;
    if (d.open >= d.close) ctx.addIssue({ code: "custom", message: "Closing time must be after opening time" });
    if (!!d.breakStart !== !!d.breakEnd) ctx.addIssue({ code: "custom", message: "Give both break times or neither" });
    if (d.breakStart && d.breakEnd && !(d.open < d.breakStart && d.breakStart < d.breakEnd && d.breakEnd < d.close))
      ctx.addIssue({ code: "custom", message: "The break must be inside opening hours" });
  });

/** Office phone: landlines (046…) and mobiles, kept as typed. */
const phone = z
  .string()
  .trim()
  .max(30)
  .refine((v) => /^\+?[\d\s()-]{7,30}$/.test(v) && v.replace(/\D/g, "").length >= 7, "Not a phone number");

export const officeServiceSchema = z.object({
  nameEn: z.string().trim().min(2, "Service name is required").max(160),
  nameAm: opt(160),
  requirements: opt(2000),
  fee: opt(120),
  duration: opt(120),
});

export const officeSchema = z.object({
  nameEn: z.string().trim().min(3, "Name is required").max(160),
  nameAm: opt(160),
  category: z.enum(OFFICE_CATEGORIES),
  descriptionEn: z.string().trim().max(4000).default(""),
  descriptionAm: opt(4000),
  phones: z.array(phone).max(6).default([]),
  email: z.string().trim().max(120).email("Not an email address").optional().or(z.literal("")).transform((v) => v || null),
  website: z
    .string()
    .trim()
    .max(300)
    .url("Must start with https://")
    .refine((v) => /^https?:\/\//.test(v), "Must start with https://")
    .optional()
    .or(z.literal(""))
    .transform((v) => v || null),
  addressEn: opt(300),
  addressAm: opt(300),
  areaId: opt(40),
  lat: z.number().min(3).max(15).nullable().optional().transform((v) => v ?? null),
  lng: z.number().min(33).max(48).nullable().optional().transform((v) => v ?? null),
  hours: z.array(day).length(7),
  hoursNoteEn: opt(300),
  hoursNoteAm: opt(300),
  isActive: z.boolean().default(true),
  featured: z.boolean().default(false),
  /** Staff confirmed every detail with the office today. */
  markVerified: z.boolean().default(false),
  services: z.array(officeServiceSchema).max(60).default([]),
});
export type OfficeInput = z.input<typeof officeSchema>;

/** Public "something is wrong" note. */
export const officeReportSchema = z.object({
  officeId: z.string().trim().min(1).max(40),
  message: z.string().trim().min(10, "message.min").max(1500, "message.max"),
  name: z.string().trim().max(80).optional().transform((v) => v || undefined),
  phone: z.string().trim().max(30).optional().transform((v) => v || undefined),
  email: optionalEmailSchema,
  website: z.string().optional(),
});
export type OfficeReportInput = z.input<typeof officeReportSchema>;
