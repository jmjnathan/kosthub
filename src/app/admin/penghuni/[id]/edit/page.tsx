import { notFound } from "next/navigation";
import { TenantForm } from "@/components/admin/TenantForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { getTenantForEdit } from "@/server/queries/tenants";

export const metadata = { title: "Ubah Penghuni" };

type Props = {
  params: Promise<{ id: string }>;
  /** ?kembali=detail → setelah simpan/batal kembali ke halaman detail, bukan daftar */
  searchParams: Promise<{ kembali?: string }>;
};

export default async function EditTenantPage({ params, searchParams }: Props) {
  const [{ id }, { kembali }] = await Promise.all([params, searchParams]);
  const tenant = await getTenantForEdit(id);
  if (!tenant) notFound();

  return (
    <>
      <PageHeader title={`Ubah Penghuni ${tenant.name}`} subtitle="Perubahan langsung berlaku, termasuk data login." />
      <TenantForm
        id={tenant.id}
        initial={tenant.values}
        backHref={kembali === "detail" ? `/admin/penghuni/${tenant.id}` : undefined}
      />
    </>
  );
}
