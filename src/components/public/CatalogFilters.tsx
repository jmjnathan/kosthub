"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useTransition } from "react";
import { Dropdown } from "primereact/dropdown";
import { SearchInput } from "@/components/ui/SearchInput";

type Option = { label: string; value: string };

type CatalogFiltersProps = {
  typeOptions: Option[];
  priceOptions: Option[];
};

const GENDER_OPTIONS: Option[] = [
  { label: "Putra", value: "MALE" },
  { label: "Putri", value: "FEMALE" },
];

/** Pencarian + chip filter (Tipe Kamar, Harga, Putra/Putri) yang disimpan di URL. */
export function CatalogFilters({ typeOptions, priceOptions }: CatalogFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  const setParam = useCallback(
    (key: string, value: string | null | undefined) => {
      const next = new URLSearchParams(params.toString());
      if (value) next.set(key, value);
      else next.delete(key);
      const qs = next.toString();
      startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
    },
    [params, pathname, router],
  );

  const onSearch = useCallback((q: string) => setParam("q", q), [setParam]);

  const chip = (key: string, placeholder: string, options: Option[]) => (
    <Dropdown
      value={params.get(key)}
      options={options}
      onChange={(e) => setParam(key, e.value)}
      placeholder={placeholder}
      showClear={!!params.get(key)}
      className="filter-chip"
      aria-label={placeholder}
    />
  );

  return (
    <div className="flex flex-column gap-3 mb-3" aria-busy={pending}>
      <SearchInput
        onSearch={onSearch}
        defaultValue={params.get("q") ?? ""}
        placeholder="Pencarian"
        className="w-full lg:w-30rem"
      />
      <div className="filter-row">
        {chip("type", "Tipe Kamar", typeOptions)}
        {chip("price", "Harga", priceOptions)}
        {chip("gender", "Putra / Putri", GENDER_OPTIONS)}
      </div>
    </div>
  );
}
