"use client";

import { useActionState } from "react";
import { Button } from "primereact/button";
import { InputText } from "primereact/inputtext";
import { Message } from "primereact/message";
import { FormField } from "@/components/ui/FormField";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { registerAction } from "@/server/actions/auth";

export function RegisterForm() {
  const [state, formAction, pending] = useActionState(registerAction, undefined);
  const err = state?.fieldErrors;
  const v = state?.values;

  return (
    <form action={formAction} className="flex flex-column gap-3" noValidate>
      {state?.error && <Message severity="error" text={state.error} className="w-full justify-content-start" />}

      <FormField label="Nama Lengkap" htmlFor="name" required error={err?.name?.[0]}>
        <InputText id="name" name="name" autoComplete="name" defaultValue={v?.name} invalid={!!err?.name} className="w-full" />
      </FormField>

      <FormField
        label="Username"
        htmlFor="username"
        required
        hint="Dipakai untuk login. Huruf kecil, angka, titik, atau garis bawah."
        error={err?.username?.[0]}
      >
        <InputText
          id="username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          defaultValue={v?.username}
          invalid={!!err?.username}
          className="w-full"
        />
      </FormField>

      <FormField label="Email" htmlFor="email" required error={err?.email?.[0]}>
        <InputText
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={v?.email}
          invalid={!!err?.email}
          className="w-full"
        />
      </FormField>

      <FormField label="No. HP / WhatsApp" htmlFor="phone" required error={err?.phone?.[0]}>
        <InputText
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="081234567890"
          defaultValue={v?.phone}
          invalid={!!err?.phone}
          className="w-full"
        />
      </FormField>

      <FormField label="Kata Sandi" htmlFor="password" required hint="Minimal 8 karakter" error={err?.password?.[0]}>
        <PasswordInput id="password" name="password" autoComplete="new-password" invalid={!!err?.password} />
      </FormField>

      <FormField label="Ulangi Kata Sandi" htmlFor="confirmPassword" required error={err?.confirmPassword?.[0]}>
        <PasswordInput
          id="confirmPassword"
          name="confirmPassword"
          autoComplete="new-password"
          invalid={!!err?.confirmPassword}
        />
      </FormField>

      <Button type="submit" label="Daftar" icon="pi pi-user-plus" loading={pending} className="w-full mt-2" />
    </form>
  );
}
