import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/page-header";
import { OfficeEditor } from "@/components/admin/offices-admin";
import { emptyOffice } from "@/lib/offices";
import { requireStaffPage } from "@/lib/auth";
import { adminAreas, categoryLabels, officeDraft } from "../data";

export const metadata: Metadata = { title: "Add office" };

/** ?from=<id> starts from a copy of another office (many kebeles share services and hours). */
export default async function NewOfficePage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  await requireStaffPage();
  const { from } = await searchParams;
  const [areas, copy] = await Promise.all([adminAreas(), typeof from === "string" ? officeDraft(from) : null]);
  const initial = copy ? { ...copy.draft, nameEn: "", nameAm: "", phones: [""], email: "", addressEn: "", addressAm: "", lat: null, lng: null, featured: false } : emptyOffice();
  return (
    <>
      <AdminPageHeader
        title="Add office"
        description={copy ? `Copied the type, description, hours and services from ${copy.office.nameEn}. Add this office's own name, phones and location.` : "Fill in what you confirmed. You can come back and add more later."}
        crumbs={[{ href: "/admin/offices", label: "Government offices" }, { label: "Add" }]}
      />
      <OfficeEditor id={null} slug={null} verifiedAt={null} initial={initial} areas={areas} categoryLabels={categoryLabels} />
    </>
  );
}
