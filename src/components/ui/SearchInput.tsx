"use client";

import { useEffect, useRef, useState } from "react";
import { IconField } from "primereact/iconfield";
import { InputIcon } from "primereact/inputicon";
import { InputText } from "primereact/inputtext";
import { useDebounce } from "@/composables/useDebounce";

type SearchInputProps = {
  /** Dipanggil setelah user berhenti mengetik (debounced) */
  onSearch: (value: string) => void;
  defaultValue?: string;
  placeholder?: string;
  delay?: number;
  className?: string;
};

export function SearchInput({
  onSearch,
  defaultValue = "",
  placeholder = "Cari…",
  delay = 400,
  className,
}: SearchInputProps) {
  const [value, setValue] = useState(defaultValue);
  const debounced = useDebounce(value, delay);
  const lastSent = useRef(defaultValue.trim());

  useEffect(() => {
    const next = debounced.trim();
    if (next === lastSent.current) return; // jangan panggil ulang untuk nilai yang sama
    lastSent.current = next;
    onSearch(next);
  }, [debounced, onSearch]);

  return (
    <IconField iconPosition="left" className={className}>
      <InputIcon className="pi pi-search" />
      <InputText
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className="w-full"
        type="search"
        aria-label={placeholder}
      />
    </IconField>
  );
}
