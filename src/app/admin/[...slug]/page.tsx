import { notFound } from "next/navigation";
import { ComingSoon } from "@/components/ui/ComingSoon";
import { ADMIN_NAV } from "@/constants/navigation";
import { getNavTrail } from "@/lib/navigation";

/**
 * Penampung sementara untuk menu admin yang belum punya halaman.
 * Begitu folder menu diberi page.tsx sendiri, route itu otomatis menang atas catch-all ini.
 */
export default async function AdminPlaceholderPage({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  const trail = getNavTrail(ADMIN_NAV, `/admin/${slug.join("/")}`);
  if (trail.length < 2) notFound();

  return <ComingSoon title={trail[trail.length - 1].label} backHref="/admin" />;
}
