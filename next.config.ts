import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Indikator dev Next.js dipindah ke kanan agar tidak menutupi blok profil di dasar sidebar
  devIndicators: { position: "bottom-right" },
  experimental: {
    // Server Action menerima foto kamar (maks. 10 foto × 2 MB setelah dikompres di browser).
    // Bawaan Next.js hanya 1 MB.
    serverActions: { bodySizeLimit: "22mb" },
  },
  images: {
    // Izinkan <Image> memuat foto kamar/KTP/bukti bayar dari storage eksternal
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "*.supabase.co" },
    ],
  },
};

export default nextConfig;
