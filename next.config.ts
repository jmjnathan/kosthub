import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Izinkan <Image> memuat foto kamar/KTP/bukti bayar dari storage eksternal
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "*.supabase.co" },
    ],
  },
};

export default nextConfig;
