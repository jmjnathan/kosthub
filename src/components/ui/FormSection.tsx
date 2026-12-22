type FormSectionProps = {
  title: string;
  description?: string;
  children: React.ReactNode;
};

/**
 * Satu bagian form (judul + keterangan + grid field). Antar-bagian otomatis diberi garis pemisah.
 * Isi dengan <FormField className="col-12 md:col-6"> agar 2 kolom di laptop, 1 kolom di mobile.
 */
export function FormSection({ title, description, children }: FormSectionProps) {
  return (
    <section className="form-section">
      <div className="form-section__head">
        <h2 className="form-section__title">{title}</h2>
        {description && <p className="form-section__desc">{description}</p>}
      </div>
      <div className="grid">{children}</div>
    </section>
  );
}
