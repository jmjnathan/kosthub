import { notFound } from "next/navigation";
import { ComingSoon } from "@/components/ui/ComingSoon";
import { PORTAL_NAV } from "@/constants/navigation";
import { getNavTrail } from "@/lib/navigation";

/** Penampung sementara untuk halaman portal yang belum dibuat (tagihan, komplain, profil). */
export default async function PortalPlaceholderPage({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  const trail = getNavTrail(PORTAL_NAV, `/portal/${slug.join("/")}`);
  if (trail.length < 2) notFound();

  return <ComingSoon title={trail[trail.length - 1].label} backHref="/portal" />;
}
