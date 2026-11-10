"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn, signOut } from "@/auth";
import { ROLE_HOME } from "@/constants/auth";
import { prisma } from "@/lib/prisma";
import { loginSchema, registerSchema } from "@/lib/validations/auth";

export type AuthFormState =
  | {
      error?: string;
      fieldErrors?: Record<string, string[] | undefined>;
      values?: Record<string, string>;
    }
  | undefined;

/**
 * Ambil hanya path + query dari callbackUrl (middleware mengirim URL absolut).
 * Origin selalu dibuang, jadi tidak bisa dipakai untuk open redirect ke domain lain.
 */
function safeCallbackUrl(value: FormDataEntryValue | null): string | null {
  if (typeof value !== "string" || !value) return null;
  try {
    const url = new URL(value, "http://internal.invalid");
    const path = url.pathname + url.search;
    return path.startsWith("/") && !path.startsWith("//") ? path : null;
  } catch {
    return null;
  }
}

export async function loginAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = loginSchema.safeParse({
    username: formData.get("username"),
    password: formData.get("password"),
  });
  const values = { username: String(formData.get("username") ?? "") };
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors, values };

  try {
    await signIn("credentials", { ...parsed.data, redirect: false });
  } catch (error) {
    if (error instanceof AuthError) return { error: "Username atau kata sandi salah.", values };
    throw error;
  }

  const user = await prisma.user.findUnique({
    where: { username: parsed.data.username },
    select: { role: true },
  });
  redirect(safeCallbackUrl(formData.get("callbackUrl")) ?? ROLE_HOME[user?.role ?? "GUEST"]);
}

export async function registerAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const raw = {
    name: String(formData.get("name") ?? ""),
    username: String(formData.get("username") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  };
  const values = { name: raw.name, username: raw.username, email: raw.email, phone: raw.phone };

  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors, values };

  const { name, username, email, phone, password } = parsed.data;
  const [usernameTaken, emailTaken] = await Promise.all([
    prisma.user.findUnique({ where: { username }, select: { id: true } }),
    prisma.user.findUnique({ where: { email }, select: { id: true } }),
  ]);
  if (usernameTaken || emailTaken) {
    return {
      fieldErrors: {
        username: usernameTaken ? ["Username sudah dipakai"] : undefined,
        email: emailTaken ? ["Email sudah terdaftar"] : undefined,
      },
      values,
    };
  }

  // Pendaftar publik selalu GUEST; admin yang menaikkan ke TENANT saat kontrak dibuat
  await prisma.user.create({
    data: { name, username, email, phone, role: "GUEST", passwordHash: await bcrypt.hash(password, 12) },
  });

  await signIn("credentials", { username, password, redirect: false });
  redirect(ROLE_HOME.GUEST);
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}
