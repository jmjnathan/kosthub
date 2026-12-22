import Link from "next/link";
import { APP_NAME } from "@/constants/app";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="auth-page">
      <div className="w-full" style={{ maxWidth: "26rem" }}>
        <Link href="/" className="flex align-items-center justify-content-center gap-2 no-underline text-primary mb-4">
          <i className="pi pi-building text-3xl" aria-hidden />
          <span className="text-2xl font-bold">{APP_NAME}</span>
        </Link>
        <div className="app-card p-4 md:p-5">{children}</div>
      </div>
    </main>
  );
}
