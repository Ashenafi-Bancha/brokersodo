import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminPageHeader } from "@/components/admin/page-header";
import { OfficeEditor } from "@/components/admin/offices-admin";
import { requireStaffPage } from "@/lib/auth";
import { adminAreas, categoryLabels, officeDraft } from "../data";

export const metadata: Metadata = { title: "Edit office" };

export default async function EditOfficePage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaffPage();
  const { id } = await params;
  const [areas, found] = await Promise.all([adminAreas(), officeDraft(id)]);
  if (!found) notFound();
  const { office, draft } = found;
  return (
    <>
      <AdminPageHeader title={office.nameEn} description={categoryLabels[office.category] ?? office.category} crumbs={[{ href: "/admin/offices", label: "Government offices" }, { label: office.nameEn }]} />
      <OfficeEditor key={office.updatedAt.toISOString()} id={office.id} slug={office.slug} verifiedAt={office.verifiedAt?.toISOString() ?? null} initial={draft} areas={areas} categoryLabels={categoryLabels} />
    </>
  );
}
