"use client";

import { useState } from "react";
import { IconField } from "primereact/iconfield";
import { InputIcon } from "primereact/inputicon";
import { InputText, type InputTextProps } from "primereact/inputtext";

/** Input kata sandi dengan tombol tampil/sembunyi; tetap bekerja dengan <form action> (pakai `name`). */
export function PasswordInput(props: Omit<InputTextProps, "type">) {
  const [visible, setVisible] = useState(false);

  return (
    <IconField iconPosition="right">
      <InputText {...props} type={visible ? "text" : "password"} className={`w-full ${props.className ?? ""}`} />
      <InputIcon
        className={`pi ${visible ? "pi-eye-slash" : "pi-eye"} cursor-pointer`}
        onClick={() => setVisible((v) => !v)}
        role="button"
        aria-label={visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
      />
    </IconField>
  );
}
