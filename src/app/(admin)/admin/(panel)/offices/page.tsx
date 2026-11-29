import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/page-header";
import { OfficesView } from "@/components/admin/offices-admin";
import { Button } from "@/components/ui/button";
import { requireStaffPage } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasHours } from "@/lib/offices";
import { categoryLabels } from "./data";

export const metadata: Metadata = { title: "Government offices" };

export default async function AdminOfficesPage() {
  const session = await requireStaffPage();
  const [rows, reports] = await Promise.all([
    db.govOffice.findMany({
      orderBy: [{ category: "asc" }, { nameEn: "asc" }],
      take: 2000,
      include: { area: { select: { nameEn: true } }, _count: { select: { services: true, reports: { where: { resolved: false } } } } },
    }),
    db.govOfficeReport.findMany({ orderBy: [{ resolved: "asc" }, { createdAt: "desc" }], take: 60, include: { office: { select: { nameEn: true } } } }),
  ]);
  const never = rows.filter((r) => !r.verifiedAt).length;
  return (
    <>
      <AdminPageHeader
        title="Government offices"
        description={`${rows.length} offices${never ? `, ${never} never checked` : ""}. Enter only details you confirmed with the office (visit or call), then tick “I checked these details”. Visitors can send corrections, shown here.`}
        crumbs={[{ label: "Government offices" }]}
        actions={
          <Button asChild>
            <Link href="/admin/offices/new">
              <Plus /> Add office
            </Link>
          </Button>
        }
      />
      <OfficesView
        isAdmin={session.user.role === "ADMIN"}
        categoryLabels={categoryLabels}
        reports={reports.map((r) => ({ id: r.id, officeId: r.officeId, officeName: r.office.nameEn, message: r.message, name: r.name, phone: r.phone, resolved: r.resolved, createdAt: r.createdAt.toISOString() }))}
        rows={rows.map((r) => ({
          id: r.id,
          slug: r.slug,
          nameEn: r.nameEn,
          nameAm: r.nameAm,
          category: r.category,
          area: r.area?.nameEn ?? "",
          phones: r.phones,
          services: r._count.services,
          isActive: r.isActive,
          featured: r.featured,
          hasPin: r.lat != null && r.lng != null,
          hasHours: hasHours(r.hours),
          verifiedAt: r.verifiedAt?.toISOString() ?? null,
          updatedAt: r.updatedAt.toISOString(),
          openReports: r._count.reports,
        }))}
      />
    </>
  );
}
