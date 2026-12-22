"use client";

/* eslint-disable @next/next/no-img-element */

/**
 * Unggah banyak foto: pilih / seret file, atur urutan, pilih sampul, hapus.
 * Dipakai di form kamar; bisa dipakai ulang untuk foto lain (mis. bukti bayar).
 *
 * Nilainya daftar PhotoItem terkontrol (disimpan di state form):
 *   - foto tersimpan punya `id` (dari database)
 *   - foto baru punya `file` (sudah dikompres) + URL pratinjau sementara
 * Saat submit, ubah jadi FormData dengan buildPhotoForm() lalu kirim ke Server Action,
 * yang membacanya dengan parsePhotoForm() (src/server/services/photos.ts).
 */

import { useEffect, useRef, useState } from "react";
import { Button } from "primereact/button";
import { compressImage } from "@/lib/utils/image";

export type PhotoItem = {
  /** Kunci unik untuk React */
  key: string;
  url: string;
  /** Foto yang sudah tersimpan */
  id?: string;
  /** Foto baru yang belum diunggah */
  file?: File;
};

type PhotoUploaderProps = {
  id: string;
  value: PhotoItem[];
  onChange: (items: PhotoItem[]) => void;
  /** Pesan untuk file yang ditolak (terlalu besar, bukan gambar, melebihi jumlah) */
  onReject: (message: string) => void;
  limits: { maxCount: number; maxBytes: number; accept: string };
  invalid?: boolean;
  disabled?: boolean;
  /** false = tanpa sampul & urutan (mis. foto komplain) */
  sortable?: boolean;
};

/** Ubah foto saat ini (dari database) menjadi PhotoItem */
export function toPhotoItems(photos: { id: string; url: string }[]): PhotoItem[] {
  return photos.map((p) => ({ key: p.id, id: p.id, url: p.url }));
}

/** FormData untuk Server Action: plan = urutan akhir (pertama = sampul), files = foto baru */
export function buildPhotoForm(items: PhotoItem[]): FormData {
  const form = new FormData();
  const plan: ({ id: string } | { file: number })[] = [];
  for (const item of items) {
    if (item.file) {
      plan.push({ file: form.getAll("files").length });
      form.append("files", item.file, item.file.name);
    } else if (item.id) {
      plan.push({ id: item.id });
    }
  }
  form.set("plan", JSON.stringify(plan));
  return form;
}

let newKey = 0;
const megabytes = (bytes: number) => `${Math.round((bytes / 1024 / 1024) * 10) / 10} MB`;

export function PhotoUploader({ id, value, onChange, onReject, limits, invalid, disabled, sortable = true }: PhotoUploaderProps) {
  const [processing, setProcessing] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  // Nilai terbaru, karena kompresi berjalan async
  const latest = useRef(value);
  latest.current = value;

  // URL pratinjau yang dibuat komponen ini; dilepas saat foto dihapus / halaman ditinggalkan
  const previews = useRef(new Set<string>());
  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const busy = processing || disabled;
  const accepted = limits.accept.split(",");
  const remaining = limits.maxCount - value.length;
  // Satu foto saja (mis. bukti bayar): tanpa sampul & urutan, cukup tombol hapus
  const single = limits.maxCount === 1;
  const ordered = sortable && !single;

  async function addFiles(list: FileList | null) {
    const files = Array.from(list ?? []);
    if (files.length === 0 || busy) return;

    const problems: string[] = [];
    const room = limits.maxCount - latest.current.length;
    if (files.length > room) {
      problems.push(
        room > 0
          ? `Maksimal ${limits.maxCount} foto; ${files.length - room} foto tidak ditambahkan.`
          : `Sudah ${limits.maxCount} foto. Hapus salah satu untuk menambah yang baru.`,
      );
    }

    setProcessing(true);
    const added: PhotoItem[] = [];
    for (const original of files.slice(0, Math.max(room, 0))) {
      if (!original.type.startsWith("image/")) {
        problems.push(`"${original.name}" bukan file gambar.`);
        continue;
      }
      const file = await compressImage(original);
      if (!file) {
        problems.push(`"${original.name}" tidak bisa dibaca sebagai gambar. Gunakan JPG, PNG, atau WebP.`);
      } else if (!accepted.includes(file.type)) {
        problems.push(`Format "${original.name}" tidak didukung. Gunakan JPG, PNG, atau WebP.`);
      } else if (file.size > limits.maxBytes) {
        problems.push(`"${original.name}" terlalu besar (maks. ${megabytes(limits.maxBytes)}).`);
      } else {
        const url = URL.createObjectURL(file);
        previews.current.add(url);
        added.push({ key: `new-${++newKey}`, url, file });
      }
    }
    setProcessing(false);

    if (added.length > 0) onChange([...latest.current, ...added]);
    if (problems.length > 0) onReject(problems.join(" "));
  }

  function remove(index: number) {
    const item = value[index];
    if (previews.current.delete(item.url)) URL.revokeObjectURL(item.url);
    onChange(value.filter((_, i) => i !== index));
  }

  function move(from: number, to: number) {
    const next = [...value];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  }

  return (
    <div
      className={`photo-uploader${dragOver ? " is-dragover" : ""}${invalid ? " is-invalid" : ""}`}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        if (!busy) setDragOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragOver(false);
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setDragOver(false);
        void addFiles(e.dataTransfer.files);
      }}
    >
      <ul className="photo-grid">
        {value.map((photo, i) => (
          <li key={photo.key} className="photo-tile">
            <img src={photo.url} alt={`Foto ${i + 1}`} />
            {!ordered ? null : i === 0 ? (
              <span className="photo-tile__badge">
                <i className="pi pi-star-fill" aria-hidden /> Sampul
              </span>
            ) : (
              <span className="photo-tile__index">{i + 1}</span>
            )}
            <div className="photo-tile__actions">
              {ordered && (
                <>
                  <Button
                    type="button"
                    icon="pi pi-star"
                    rounded
                    text
                    disabled={busy || i === 0}
                    onClick={() => move(i, 0)}
                    aria-label={`Jadikan foto ${i + 1} sampul`}
                    tooltip="Jadikan sampul"
                    tooltipOptions={{ position: "top" }}
                  />
                  <Button
                    type="button"
                    icon="pi pi-arrow-left"
                    rounded
                    text
                    disabled={busy || i === 0}
                    onClick={() => move(i, i - 1)}
                    aria-label={`Geser foto ${i + 1} ke kiri`}
                    tooltip="Geser ke kiri"
                    tooltipOptions={{ position: "top" }}
                  />
                  <Button
                    type="button"
                    icon="pi pi-arrow-right"
                    rounded
                    text
                    disabled={busy || i === value.length - 1}
                    onClick={() => move(i, i + 1)}
                    aria-label={`Geser foto ${i + 1} ke kanan`}
                    tooltip="Geser ke kanan"
                    tooltipOptions={{ position: "top" }}
                  />
                </>
              )}
              <Button
                type="button"
                icon="pi pi-trash"
                rounded
                text
                className="is-danger"
                disabled={busy}
                onClick={() => remove(i)}
                aria-label={`Hapus foto ${i + 1}`}
                tooltip="Hapus"
                tooltipOptions={{ position: "top" }}
              />
            </div>
          </li>
        ))}

        {remaining > 0 && (
          <li className={`photo-add${busy ? " is-busy" : ""}`}>
            <input
              id={id}
              type="file"
              accept={limits.accept}
              multiple={!single}
              disabled={busy}
              className="photo-add__input"
              onChange={(e) => {
                void addFiles(e.target.files);
                e.target.value = ""; // agar file yang sama bisa dipilih lagi
              }}
            />
            <label htmlFor={id} className="photo-add__label">
              <i className={processing ? "pi pi-spin pi-spinner" : "pi pi-images"} aria-hidden />
              <span className="font-medium">{processing ? "Memproses foto…" : single ? "Pilih foto" : "Tambah foto"}</span>
              {!processing && <small>klik atau seret ke sini</small>}
            </label>
          </li>
        )}
      </ul>

      <p className="photo-uploader__meta">
        <span>
          {single ? `JPG, PNG, atau WebP, maks. ${megabytes(limits.maxBytes)}` : `${value.length}/${limits.maxCount} foto`}
        </span>
        {ordered && value.length > 1 && <span>Foto pertama menjadi sampul. Atur urutan dengan tombol panah.</span>}
      </p>
    </div>
  );
}
