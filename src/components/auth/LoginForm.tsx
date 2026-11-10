"use client";

import { useActionState } from "react";
import { Button } from "primereact/button";
import { InputText } from "primereact/inputtext";
import { Message } from "primereact/message";
import { FormField } from "@/components/ui/FormField";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { loginAction } from "@/server/actions/auth";

export function LoginForm({ callbackUrl }: { callbackUrl?: string }) {
  const [state, formAction, pending] = useActionState(loginAction, undefined);
  const err = state?.fieldErrors;

  return (
    <form action={formAction} className="flex flex-column gap-3" noValidate>
      {state?.error && <Message severity="error" text={state.error} className="w-full justify-content-start" />}
      {callbackUrl && <input type="hidden" name="callbackUrl" value={callbackUrl} />}

      <FormField label="Username" htmlFor="username" error={err?.username?.[0]}>
        <InputText
          id="username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          defaultValue={state?.values?.username}
          invalid={!!err?.username}
          className="w-full"
          required
          autoFocus
        />
      </FormField>

      <FormField label="Kata Sandi" htmlFor="password" error={err?.password?.[0]}>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="current-password"
          invalid={!!err?.password}
          required
        />
      </FormField>

      <Button type="submit" label="Masuk" icon="pi pi-sign-in" loading={pending} className="w-full mt-2" />
    </form>
  );
}
