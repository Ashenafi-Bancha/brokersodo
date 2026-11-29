"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, BadgeCheck, Check, Copy, ExternalLink, Eye, EyeOff, Loader2, Pencil, Plus, RotateCcw, Save, Star, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import { Switch } from "@/components/ui/switch";
import { MapPicker } from "@/components/listings/map-lazy";
import { DataTable, ColumnSelectFilter, type ColumnDef } from "./data-table";
import { useConfirm, useRunAction } from "./confirm";
import { deleteOfficeAction, resolveOfficeReportAction, saveOfficeAction, setOfficeActiveAction } from "@/server/actions/admin-offices";
import { DEFAULT_HOURS, OFFICE_CATEGORIES, formatTime, type DayHours, type OfficeDraft } from "@/lib/offices";
import { relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export type OfficeRow = {
  id: string;
  slug: string;
  nameEn: string;
  nameAm: string | null;
  category: string;
  area: string;
  phones: string[];
  services: number;
  isActive: boolean;
  featured: boolean;
  hasPin: boolean;
  hasHours: boolean;
  verifiedAt: string | null;
  updatedAt: string;
  openReports: number;
};

export type ReportRow = { id: string; officeId: string; officeName: string; message: string; name: string | null; phone: string | null; resolved: boolean; createdAt: string };

export function OfficesView({ rows, reports, categoryLabels, isAdmin }: { rows: OfficeRow[]; reports: ReportRow[]; categoryLabels: Record<string, string>; isAdmin: boolean }) {
  const router = useRouter();
  const confirm = useConfirm();
  const { run, pending } = useRunAction();
  const columns = React.useMemo<ColumnDef<OfficeRow, unknown>[]>(
    () => [
      {
        accessorKey: "nameEn",
        header: "Office",
        enableHiding: false,
        accessorFn: (r) => `${r.nameEn} ${r.nameAm ?? ""} ${r.phones.join(" ")}`,
        cell: ({ row: { original: r } }) => (
          <span className={cn(!r.isActive && "opacity-50")}>
            <Link href={`/admin/offices/${r.id}`} className="inline-flex items-center gap-1 font-semibold text-fg hover:text-primary">
              {r.featured && <Star className="size-3.5 fill-yellow-500 text-yellow-500" aria-label="Popular" />} {r.nameEn}
            </Link>
            <span className="block text-xs text-muted">
              {r.nameAm ? `${r.nameAm} · ` : ""}
              {r.phones[0] ?? "no phone"}
            </span>
          </span>
        ),
      },
      {
        accessorKey: "category",
        header: "Type",
        filterFn: (row, id, v) => !v || row.getValue(id) === v,
        cell: ({ getValue }) => <span className="text-sm">{categoryLabels[String(getValue())] ?? String(getValue())}</span>,
      },
      { accessorKey: "area", header: "Area" },
      {
        id: "completeness",
        header: "Details",
        accessorFn: (r) => Number(r.hasHours) + Number(r.hasPin) + Number(r.services > 0) + Number(r.phones.length > 0),
        cell: ({ row: { original: r } }) => (
          <span className="flex flex-wrap gap-1 text-xs">
            <Pill ok={r.phones.length > 0}>Phone</Pill>
            <Pill ok={r.hasHours}>Hours</Pill>
            <Pill ok={r.hasPin}>Map</Pill>
            <Pill ok={r.services > 0}>{r.services} services</Pill>
            {r.openReports > 0 && <span className="rounded-pill bg-red-500 px-2 py-0.5 font-bold text-white">{r.openReports} to fix</span>}
          </span>
        ),
      },
      {
        accessorKey: "verifiedAt",
        header: "Checked",
        cell: ({ getValue }) => {
          const v = getValue() as string | null;
          return v ? <span className="whitespace-nowrap text-muted">{relativeTime(v)}</span> : <span className="text-error">Never</span>;
        },
      },
      {
        id: "actions",
        header: "",
        enableHiding: false,
        enableSorting: false,
        cell: ({ row: { original: r } }) => (
          <div className="flex items-center justify-end gap-1">
            {r.isActive && (
              <Button asChild size="icon-sm" variant="ghost" aria-label={`View ${r.nameEn}`} title="View on site">
                <a href={`/offices/${r.slug}`} target="_blank" rel="noopener noreferrer">
                  <ExternalLink />
                </a>
              </Button>
            )}
            <Button asChild size="icon-sm" variant="ghost" aria-label={`Edit ${r.nameEn}`} title="Edit">
              <Link href={`/admin/offices/${r.id}`}>
                <Pencil />
              </Link>
            </Button>
            <Button asChild size="icon-sm" variant="ghost" aria-label={`Copy ${r.nameEn}`} title="Copy as a new office (e.g. another kebele)">
              <Link href={`/admin/offices/new?from=${r.id}`}>
                <Copy />
              </Link>
            </Button>
            <Button size="icon-sm" variant="ghost" aria-label={r.isActive ? `Hide ${r.nameEn}` : `Show ${r.nameEn}`} title={r.isActive ? "Hide" : "Show"} disabled={pending} onClick={() => run(() => setOfficeActiveAction(r.id, !r.isActive), () => router.refresh())}>
              {r.isActive ? <EyeOff /> : <Eye />}
            </Button>
            {isAdmin && (
              <Button
                size="icon-sm"
                variant="ghost"
                className="text-error"
                aria-label={`Delete ${r.nameEn}`}
                title="Delete"
                disabled={pending}
                onClick={async () => {
                  const res = await confirm({ title: `Delete ${r.nameEn}?`, description: `This permanently deletes the office, its ${r.services} services and its correction reports. It cannot be undone. To take it off the site for now, hide it instead.`, confirmLabel: "Delete", destructive: true });
                  if (res.ok) run(() => deleteOfficeAction(r.id), () => router.refresh());
                }}
              >
                <Trash2 />
              </Button>
            )}
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isAdmin, pending, categoryLabels],
  );
  const open = reports.filter((r) => !r.resolved);
  return (
    <div className="flex flex-col gap-6">
      {reports.length > 0 && (
        <section aria-labelledby="reports" className="rounded-card bg-surface p-4 shadow-card sm:p-5">
          <h2 id="reports" className="font-bold text-fg">
            Corrections from visitors <span className="text-muted">({open.length} open)</span>
          </h2>
          <ul className="mt-3 flex flex-col divide-y divide-line">
            {reports.map((r) => (
              <li key={r.id} className={cn("flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between", r.resolved && "opacity-50")}>
                <div className="min-w-0">
                  <p className="text-sm">
                    <Link href={`/admin/offices/${r.officeId}`} className="font-semibold text-primary hover:underline">
                      {r.officeName}
                    </Link>{" "}
                    <span className="text-muted">· {relativeTime(r.createdAt)}</span>
                  </p>
                  <p className="mt-1 whitespace-pre-line text-fg">{r.message}</p>
                  {(r.name || r.phone) && (
                    <p className="mt-1 text-xs text-muted">
                      From {r.name ?? "a visitor"}
                      {r.phone && (
                        <>
                          {" "}
                          ·{" "}
                          <a href={`tel:${r.phone}`} className="font-semibold text-primary">
                            {r.phone}
                          </a>
                        </>
                      )}
                    </p>
                  )}
                </div>
                <Button size="sm" variant={r.resolved ? "ghost" : "secondary"} disabled={pending} onClick={() => run(() => resolveOfficeReportAction(r.id, !r.resolved), () => router.refresh())}>
                  {r.resolved ? (
                    <>
                      <RotateCcw /> Reopen
                    </>
                  ) : (
                    <>
                      <Check /> Done
                    </>
                  )}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <DataTable
        data={rows}
        columns={columns}
        getRowId={(r) => r.id}
        storageKey="offices"
        searchPlaceholder="Search office name or phone…"
        emptyText="No offices yet. Add the first one with “Add office”."
        toolbar={(t) => <ColumnSelectFilter table={t} column="category" label="Type" options={OFFICE_CATEGORIES.map((c) => ({ value: c, label: categoryLabels[c] ?? c }))} />}
      />
    </div>
  );
}

function Pill({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return <span className={cn("rounded-pill px-2 py-0.5 font-semibold", ok ? "bg-[#DCFCE7] text-sold dark:bg-sold/25 dark:text-[#86efac]" : "bg-red-50 text-error dark:bg-error/25 dark:text-red-200")}>{children}</span>;
}

/* ───────────── Editor ───────────── */

type ServiceDraft = OfficeDraft["services"][number] & { key: string };

let keySeq = 0;
const newKey = () => `s${++keySeq}`;

export function OfficeEditor({
  id,
  initial,
  slug,
  verifiedAt,
  areas,
  categoryLabels,
}: {
  id: string | null;
  initial: OfficeDraft;
  slug: string | null;
  verifiedAt: string | null;
  areas: { id: string; name: string }[];
  categoryLabels: Record<string, string>;
}) {
  const router = useRouter();
  const [d, setD] = React.useState(() => ({ ...initial, phones: initial.phones.length ? initial.phones : [""] }));
  const [services, setServices] = React.useState<ServiceDraft[]>(() => initial.services.map((s) => ({ ...s, key: newKey() })));
  const [markVerified, setMarkVerified] = React.useState(!id);
  const [errors, setErrors] = React.useState<Record<string, string[] | undefined>>({});
  const [saving, setSaving] = React.useState(false);
  const set = <K extends keyof OfficeDraft>(k: K, v: OfficeDraft[K]) => setD((p) => ({ ...p, [k]: v }));
  const setDay = (i: number, patch: Partial<DayHours>) => setD((p) => ({ ...p, hours: p.hours.map((h, n) => (n === i ? { ...h, ...patch } : h)) }));
  const setSvc = (key: string, patch: Partial<ServiceDraft>) => setServices((p) => p.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  const moveSvc = (i: number, by: number) =>
    setServices((p) => {
      const j = i + by;
      if (j < 0 || j >= p.length) return p;
      const n = [...p];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  const err = (k: string) => errors[k]?.[0];

  const save = async () => {
    setSaving(true);
    setErrors({});
    const res = await saveOfficeAction(id, {
      ...d,
      phones: d.phones.map((p) => p.trim()).filter(Boolean),
      areaId: d.areaId || null,
      hours: d.hours.map((h) => ({ ...h, breakStart: h.breakStart || null, breakEnd: h.breakEnd || null })),
      markVerified,
      services: services.map(({ key: _k, ...s }) => s),
    });
    setSaving(false);
    if (!res.ok) {
      setErrors(res.fieldErrors ?? {});
      toast.error(res.error);
      return;
    }
    toast.success(res.message ?? "Saved");
    if (!id && res.data) router.replace(`/admin/offices/${res.data.id}`);
    else router.refresh();
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-6 pb-24"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <Card title="Office">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="o-nameEn" label="Name (English)" required error={err("nameEn")}>
            <Input id="o-nameEn" value={d.nameEn} onChange={(e) => set("nameEn", e.target.value)} placeholder="e.g. Sodo City Revenue Office" />
          </Field>
          <Field id="o-nameAm" label="Name (Amharic)" optionalLabel="recommended">
            <Input id="o-nameAm" lang="am" value={d.nameAm} onChange={(e) => set("nameAm", e.target.value)} />
          </Field>
          <Field id="o-cat" label="Type" required>
            <Select id="o-cat" value={d.category} onChange={(e) => set("category", e.target.value)}>
              {OFFICE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {categoryLabels[c] ?? c}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="o-area" label="Area" optionalLabel="optional">
            <Select id="o-area" value={d.areaId} onChange={(e) => set("areaId", e.target.value)}>
              <option value="">Wolaita Sodo (no specific area)</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field id="o-descEn" label="What this office does (English)" optionalLabel="optional" hint="Two or three sentences: who should come here and for what." error={err("descriptionEn")}>
          <Textarea id="o-descEn" rows={3} value={d.descriptionEn} onChange={(e) => set("descriptionEn", e.target.value)} />
        </Field>
        <Field id="o-descAm" label="What this office does (Amharic)" optionalLabel="optional">
          <Textarea id="o-descAm" lang="am" rows={3} value={d.descriptionAm} onChange={(e) => set("descriptionAm", e.target.value)} />
        </Field>
      </Card>

      <Card title="Contact">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold text-fg">Phone numbers</legend>
          {d.phones.map((p, i) => (
            <div key={i} className="flex gap-2">
              <Input aria-label={`Phone ${i + 1}`} type="tel" inputMode="tel" value={p} placeholder="046 551 0000" onChange={(e) => set("phones", d.phones.map((x, n) => (n === i ? e.target.value : x)))} className="max-w-xs" />
              {d.phones.length > 1 && (
                <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove phone ${i + 1}`} onClick={() => set("phones", d.phones.filter((_, n) => n !== i))}>
                  <X />
                </Button>
              )}
            </div>
          ))}
          {err("phones") && <p className="text-sm font-medium text-error">Check the phone numbers: {err("phones")}</p>}
          {d.phones.length < 6 && (
            <Button type="button" size="sm" variant="subtle" className="self-start" onClick={() => set("phones", [...d.phones, ""])}>
              <Plus /> Add phone
            </Button>
          )}
          <p className="text-[13px] text-muted">The first number is the main one (the Call button). Write it as people dial it.</p>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="o-email" label="Email" optionalLabel="optional" error={err("email")}>
            <Input id="o-email" type="email" value={d.email} onChange={(e) => set("email", e.target.value)} />
          </Field>
          <Field id="o-web" label="Website or Facebook page" optionalLabel="optional" error={err("website")}>
            <Input id="o-web" type="url" placeholder="https://" value={d.website} onChange={(e) => set("website", e.target.value)} />
          </Field>
        </div>
      </Card>

      <Card title="Location">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="o-addrEn" label="Address and landmark (English)" optionalLabel="optional" hint="e.g. Inside the city administration building, 2nd floor, near the stadium">
            <Input id="o-addrEn" value={d.addressEn} onChange={(e) => set("addressEn", e.target.value)} />
          </Field>
          <Field id="o-addrAm" label="Address and landmark (Amharic)" optionalLabel="optional">
            <Input id="o-addrAm" lang="am" value={d.addressAm} onChange={(e) => set("addressAm", e.target.value)} />
          </Field>
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold text-fg">Exact place on the map</p>
          <p className="mb-2 text-[13px] text-muted">Tap the office&apos;s building. Offices are public, so the exact pin is shown (unlike listings).</p>
          <div className="h-72 overflow-hidden rounded-card border border-line">
            <MapPicker lat={d.lat} lng={d.lng} onChange={(lat, lng) => setD((p) => ({ ...p, lat, lng }))} />
          </div>
          {d.lat != null && d.lng != null && (
            <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-fg-2">
              {d.lat.toFixed(5)}, {d.lng.toFixed(5)}
              <Button type="button" size="xs" variant="ghost" onClick={() => setD((p) => ({ ...p, lat: null, lng: null }))}>
                <X /> Remove pin
              </Button>
            </p>
          )}
        </div>
      </Card>

      <Card title="Office hours" description="Ethiopian local time, 24-hour clock (13:30 = 1:30 PM, shown to Amharic readers as ከሰዓት 7:30).">
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="subtle" onClick={() => setD((p) => ({ ...p, hours: p.hours.map((h, i) => (i === 0 ? h : i < 5 ? { ...p.hours[0] } : h)) }))}>
            Copy Monday to Tue–Fri
          </Button>
          <Button type="button" size="sm" variant="subtle" onClick={() => set("hours", DEFAULT_HOURS.map((h) => ({ ...h })))}>
            Reset to 8:30–5:30, lunch 12:30–1:30
          </Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="py-2 font-semibold">Day</th>
                <th className="py-2 font-semibold">Open</th>
                <th className="py-2 font-semibold">Opens</th>
                <th className="py-2 font-semibold">Closes</th>
                <th className="py-2 font-semibold">Lunch from</th>
                <th className="py-2 font-semibold">Lunch to</th>
              </tr>
            </thead>
            <tbody>
              {d.hours.map((h, i) => (
                <tr key={i} className="border-t border-line">
                  <th scope="row" className="py-2 pe-2 text-left font-semibold text-fg">
                    {DAYS[i]}
                  </th>
                  <td className="py-2 pe-2">
                    <Checkbox aria-label={`${DAYS[i]} open`} checked={!h.closed} onChange={(e) => setDay(i, { closed: !e.target.checked })} />
                  </td>
                  {(["open", "close", "breakStart", "breakEnd"] as const).map((k) => (
                    <td key={k} className="py-2 pe-2">
                      <Input type="time" step={300} aria-label={`${DAYS[i]} ${k}`} disabled={h.closed} value={h[k] ?? ""} onChange={(e) => setDay(i, { [k]: e.target.value || null })} className="min-h-10 w-28 px-2" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {err("hours") && <p className="text-sm font-medium text-error">Hours: {err("hours")}</p>}
        <p className="text-[13px] text-muted">
          Preview, Monday: {d.hours[0].closed ? "closed" : `${formatTime(d.hours[0].open, "en")} – ${formatTime(d.hours[0].close, "en")} / ${formatTime(d.hours[0].open, "am")} – ${formatTime(d.hours[0].close, "am")}`}
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="o-hnEn" label="Note about hours (English)" optionalLabel="optional" hint="e.g. New cases are accepted until 4:00 PM.">
            <Input id="o-hnEn" value={d.hoursNoteEn} onChange={(e) => set("hoursNoteEn", e.target.value)} />
          </Field>
          <Field id="o-hnAm" label="Note about hours (Amharic)" optionalLabel="optional">
            <Input id="o-hnAm" lang="am" value={d.hoursNoteAm} onChange={(e) => set("hoursNoteAm", e.target.value)} />
          </Field>
        </div>
      </Card>

      <Card title={`Services (${services.length})`} description="What people can do here. List the documents to bring one per line; give the official fee and how long it takes, if known.">
        {services.length === 0 && <p className="text-sm text-muted">No services yet.</p>}
        <ol className="flex flex-col gap-3">
          {services.map((s, i) => (
            <li key={s.key} className="rounded-card border border-line p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-fg">Service {i + 1}</span>
                <span className="flex gap-1">
                  <Button type="button" size="icon-sm" variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => moveSvc(i, -1)}>
                    <ArrowUp />
                  </Button>
                  <Button type="button" size="icon-sm" variant="ghost" aria-label="Move down" disabled={i === services.length - 1} onClick={() => moveSvc(i, 1)}>
                    <ArrowDown />
                  </Button>
                  <Button type="button" size="icon-sm" variant="ghost" className="text-error" aria-label={`Remove service ${i + 1}`} onClick={() => setServices((p) => p.filter((x) => x.key !== s.key))}>
                    <Trash2 />
                  </Button>
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field id={`s-${s.key}-en`} label="Name (English)" required>
                  <Input id={`s-${s.key}-en`} value={s.nameEn} placeholder="e.g. Renew a kebele ID card" onChange={(e) => setSvc(s.key, { nameEn: e.target.value })} />
                </Field>
                <Field id={`s-${s.key}-am`} label="Name (Amharic)" optionalLabel="optional">
                  <Input id={`s-${s.key}-am`} lang="am" value={s.nameAm} onChange={(e) => setSvc(s.key, { nameAm: e.target.value })} />
                </Field>
                <Field id={`s-${s.key}-req`} label="Documents to bring (one per line)" optionalLabel="optional" className="sm:col-span-2">
                  <Textarea id={`s-${s.key}-req`} rows={3} value={s.requirements} onChange={(e) => setSvc(s.key, { requirements: e.target.value })} />
                </Field>
                <Field id={`s-${s.key}-fee`} label="Fee" optionalLabel="optional">
                  <Input id={`s-${s.key}-fee`} value={s.fee} placeholder="e.g. 50 birr, or Free" onChange={(e) => setSvc(s.key, { fee: e.target.value })} />
                </Field>
                <Field id={`s-${s.key}-dur`} label="Time it takes" optionalLabel="optional">
                  <Input id={`s-${s.key}-dur`} value={s.duration} placeholder="e.g. Same day, or 3 working days" onChange={(e) => setSvc(s.key, { duration: e.target.value })} />
                </Field>
              </div>
            </li>
          ))}
        </ol>
        {err("services") && <p className="text-sm font-medium text-error">Every service needs a name.</p>}
        <Button type="button" size="sm" variant="subtle" className="self-start" onClick={() => setServices((p) => [...p, { key: newKey(), nameEn: "", nameAm: "", requirements: "", fee: "", duration: "" }])}>
          <Plus /> Add service
        </Button>
      </Card>

      <Card title="Publishing">
        <Switch id="o-active" label="Show on the website" checked={d.isActive} onCheckedChange={(v) => set("isActive", v)} />
        <Switch id="o-featured" label="Popular office" description="Shown first and highlighted." checked={d.featured} onCheckedChange={(v) => set("featured", v)} />
        <Switch
          id="o-verified"
          label={
            <span className="inline-flex items-center gap-1">
              <BadgeCheck className="size-4 text-sold" /> I checked these details with the office today
            </span>
          }
          description={verifiedAt ? `Last checked ${relativeTime(verifiedAt)}. Visitors see the date.` : "Visitors see the date it was checked."}
          checked={markVerified}
          onCheckedChange={setMarkVerified}
        />
      </Card>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur lg:left-64">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
          <span className="text-sm text-muted">{slug ? <a href={`/offices/${slug}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline">/offices/{slug}</a> : "New office"}</span>
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2 className="animate-spin" /> : <Save />} {id ? "Save office" : "Add office"}
          </Button>
        </div>
      </div>
    </form>
  );
}

function Card({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-card bg-surface p-4 shadow-card sm:p-6">
      <div>
        <h2 className="text-lg font-bold text-fg">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
      </div>
      {children}
    </section>
  );
}
