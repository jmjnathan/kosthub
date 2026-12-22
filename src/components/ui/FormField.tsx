type FormFieldProps = {
  label: string;
  htmlFor: string;
  required?: boolean;
  hint?: string;
  error?: string;
  className?: string;
  children: React.ReactNode;
};

/**
 * Label + input + pesan error yang seragam.
 * <FormField label="NIK" htmlFor="nik" required error={errors.nik}>
 *   <InputText id="nik" invalid={!!errors.nik} />
 * </FormField>
 */
export function FormField({ label, htmlFor, required, hint, error, className, children }: FormFieldProps) {
  return (
    <div className={`flex flex-column gap-2 ${className ?? ""}`}>
      <label htmlFor={htmlFor} className="font-medium text-900">
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </label>
      {children}
      {error ? (
        <small className="p-error" role="alert">
          {error}
        </small>
      ) : (
        hint && <small className="text-500">{hint}</small>
      )}
    </div>
  );
}
