import { TenantForm } from "@/components/admin/TenantForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { TENANT_FORM_DEFAULTS } from "@/lib/validations/tenant";

export const metadata = { title: "Tambah Penghuni" };

export default function NewTenantPage() {
  return (
    <>
      <PageHeader
        title="Tambah Penghuni"
        subtitle="Buat akun penghuni baru. Kolom bertanda * wajib diisi. Kontrak dibuat setelah data penghuni tersimpan."
      />
      <TenantForm initial={TENANT_FORM_DEFAULTS} />
    </>
  );
}
