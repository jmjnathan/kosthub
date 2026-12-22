"use client";

import { InputSwitch } from "primereact/inputswitch";

type FormSwitchProps = {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
};

/** Saklar ya/tidak dengan judul + keterangan, mis. "Aktif", "Tampilkan di katalog" */
export function FormSwitch({ id, label, description, checked, onChange, disabled, className = "col-12" }: FormSwitchProps) {
  return (
    <div className={className}>
      <label htmlFor={id} className="form-switch">
        <InputSwitch inputId={id} checked={checked} onChange={(e) => onChange(e.value)} disabled={disabled} />
        <span>
          <span className="block font-medium text-900">{label}</span>
          {description && <small className="text-500">{description}</small>}
        </span>
      </label>
    </div>
  );
}
