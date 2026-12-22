import Link from "next/link";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata = { title: "Daftar" };

export default function RegisterPage() {
  return (
    <>
      <h1 className="text-2xl font-bold text-900 mt-0 mb-1">Daftar Akun</h1>
      <p className="text-600 mt-0 mb-4">Buat akun untuk reservasi kamar dan janji survey.</p>
      <RegisterForm />
      <p className="text-center text-600 mt-4 mb-0">
        Sudah punya akun? <Link href="/login">Masuk</Link>
      </p>
    </>
  );
}
