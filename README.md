# KostHub — Sistem Administrasi Kos

Aplikasi web untuk mengelola kos: kamar, penghuni, kontrak, tagihan, pembayaran, komplain, dan katalog kamar untuk calon penghuni.

## Tech stack

- **Next.js 15** (App Router) + TypeScript
- **PrimeReact + PrimeFlex**, desain **Freya** (dari mkp-trafficlens): 11 warna tema × mode terang/gelap, default Marian Blue `#2B4593`
- **PostgreSQL + Prisma**
- **Auth.js (NextAuth v5)**: login username + password, RBAC (Admin / Penghuni / Tamu)

## Menjalankan di lokal

```bash
npm install
cp .env.example .env        # isi DATABASE_URL, DIRECT_URL, AUTH_SECRET (npx auth secret)
```

Belum punya PostgreSQL? Pakai database lokal bawaan proyek (tanpa Docker):

```bash
npm run db:local            # terminal 1, biarkan terbuka
# .env → DATABASE_URL & DIRECT_URL = postgresql://postgres:postgres@localhost:54329/kos
```

Lalu di terminal lain:

```bash
npx prisma migrate deploy   # buat tabel
npm run db:seed             # data contoh
npm run dev                 # http://localhost:3000
```

Akun development dari seed (jangan dipakai di produksi):

| Role     | Username | Password      |
| -------- | -------- | ------------- |
| Admin    | `admin`  | `admin12345`  |
| Penghuni | `ahmad`  | `penghuni123` |

## Struktur

```
prisma/              schema.prisma, migrations, seed.ts
src/app/
  (public)/          Guest: katalog kamar, survey, reservasi
  (auth)/            login, register
  portal/            Portal Penghuni
  admin/             Dashboard Admin
  api/               auth, webhooks, cron, upload, export
src/components/
  ui/                komponen global reusable
  crud/              ResourceTable — template halaman daftar admin
  layout/            AppShell (sidebar, topbar, bottom nav)
src/composables/     custom hooks (useToast, useConfirm, useDisclosure, ...)
src/server/          queries/, actions/, services/
src/middleware.ts    proteksi route per role
```

## Tema & tampilan

User bisa mengganti **mode (terang/gelap)** dan **warna tema** lewat tombol ⚙ di tepi kanan layar.
Sidebar bisa dilepas sematannya (tombol bulat di samping logo) → hanya ikon, melebar saat di-hover.

- File tema PrimeReact: `public/themes/<light|dark>/<warna>/theme.css` (tema Freya; `marian` dibangun dari source SCSS Freya)
- Daftar warna & default: `src/constants/theme.ts` (`THEME_COLORS`, `DEFAULT_THEME`)
- Pilihan disimpan di cookie (`theme-color`, `theme-scheme`, `sidebar-collapsed`) dan dibaca server di `src/app/layout.tsx`, jadi halaman langsung tampil dengan tema yang benar
- Layout aplikasi di `src/app/globals.css`: pakai variabel tema (`--surface-*`, `--primary-*`, `--text-color`), jangan warna hex tetap, agar ikut mode gelap

## Membuat menu admin baru

**Manajemen Kamar** (`/admin/kamar`) adalah template untuk semua menu daftar admin. Struktur halamannya:

1. Breadcrumb (otomatis dari `AppShell`)
2. Judul tebal di kiri + **maksimal 3 tombol** di kanan (`PageHeader`)
3. Card (sudut 12px) berisi:
   - filter sama lebar (`col-3`): kotak Cari + dropdown
   - kotak info (`InfoNote`) di kiri bawah filter, tombol Reset di pojok kanan
   - tabel: aksi per baris lewat tombol ⋮ yang membuka menu kecil saat di-hover (`RowActionMenu`), bukan tombol berjajar

Semua itu sudah dikerjakan `ResourceTable`, jadi menu baru cukup mengisi kolom, filter, dan aksinya.
Ikuti langkah berikut (lihat juga komentar di `src/components/crud/ResourceTable.tsx`):

1. `src/server/queries/<menu>.ts`: ambil data
2. `src/server/actions/<menu>.ts`: aksi hapus/simpan (`requireRole("ADMIN")` + `logActivity`)
3. `src/components/admin/XxxTable.tsx`: definisi kolom & filter + `<ResourceTable />` (contoh: `RoomTable.tsx`)
4. `src/app/admin/<menu>/page.tsx`: ambil data lalu render tabel

Halaman Tambah / Ubah (contoh: Tambah & Ubah Kamar):

- URL: `/admin/<menu>/baru` dan `/admin/<menu>/<id>/edit` → breadcrumb otomatis "… > Tambah" / "… > Ubah"
- Aturan validasi zod di `src/lib/validations/<menu>.ts`, dipakai di form (klien) dan di Server Action (server)
- Form di `src/components/admin/XxxForm.tsx`: `PageHeader` + card berisi `FormSection` (judul bagian + field 2 kolom) + `FormActions` (Batal/Simpan) di kanan bawah
- Logika form pakai hook `useResourceForm` (`src/composables`): state nilai & error, validasi zod di browser, kirim ke Server Action, toast, kembali ke daftar
- Server Action mengembalikan `FormResult` (`src/types/action.ts`): error per field tampil di bawah input masing-masing
- Contoh paling ringkas: Master Data → Kategori Pengeluaran (`components/admin/master/ExpenseCategory*.tsx`)

Aturan data master (Tipe Kamar, Fasilitas, Aturan Kos, Kategori Komplain, Kategori Pengeluaran):

- Kolom & filter **Status Aktif/Nonaktif** pakai `activeStatusColumn()` / `activeStatusFilter()` (`components/crud/presets.tsx`), saklar **Aktif** di form pakai `FormSwitch`
- Data yang **masih dipakai** (tipe dipakai kamar, kategori dipakai tiket/pengeluaran, dst.) **tidak bisa dihapus**: pesan error menyarankan untuk menonaktifkannya
- Nama tidak boleh kembar (beda huruf besar/kecil pun dianggap sama); **Urutan Tampil** kosong = taruh paling akhir
- Setiap tambah/ubah/hapus dicatat di Log Aktivitas

## Upload foto

Contoh lengkapnya ada di form kamar (bagian **Foto Kamar**). Admin bisa mengunggah hingga 10 foto per kamar,
mengatur urutan, dan memilih sampul. Di katalog Guest, foto-foto itu bisa digeser di kartu kamar.

- `PhotoUploader` (`src/components/ui`): pilih/seret file, atur urutan, hapus. Foto diperkecil di browser
  (maks. 1600 px, WebP) sebelum dikirim, jadi foto HP 5 MB biasanya tinggal ±300 KB
- `buildPhotoForm()` → Server Action → `parsePhotoForm()` + `storePhotos()` (`src/server/services/photos.ts`):
  server memeriksa jumlah, ukuran, dan isi file (benar-benar JPG/PNG/WebP, bukan sekadar nama file)
- `PhotoCarousel` (`src/components/ui`): geser foto di sisi Guest (swipe di HP, panah di laptop)
- Batas foto: `ROOM_PHOTO_LIMITS` di `src/lib/validations/room.ts`. Batas ukuran kiriman Server Action ada di
  `next.config.ts` (`serverActions.bodySizeLimit`)

**Penyimpanan file** (`src/lib/storage/index.ts`): saat ini file disimpan di folder `uploads/` di root proyek
(tidak di-commit) dan disajikan lewat URL `/uploads/...`. Cocok untuk lokal dan server sendiri (VPS).
Jika deploy ke Vercel, disk-nya tidak permanen: ganti isi `saveFile`/`deleteFile` ke Cloudinary atau
Supabase Storage (env sudah disiapkan di `.env.example`). Bagian lain tidak perlu diubah.

## Keuangan: Pengeluaran & Laba-Rugi

- **Pengeluaran** (`/admin/keuangan/pengeluaran`): catat biaya per kategori + foto struk (folder privat `receipts/`, khusus admin).
- **Laba-Rugi** (`/admin/keuangan/laporan`): berbasis kas. Pendapatan = pembayaran terverifikasi menurut tanggal bayar (WIB),
  dibagi ke jenis rincian tagihannya (`src/lib/utils/finance.ts`). Perhitungannya di `src/server/queries/finance.ts`,
  dipakai juga oleh angka pendapatan di Dashboard.
- **Deposit bukan pendapatan** karena merupakan titipan; yang dihitung hanya potongannya saat kontrak berakhir.

## Reservasi

Alur: **Menunggu → Disetujui → Jadi Kontrak** (atau Ditolak / Dibatalkan / Kedaluwarsa). Logikanya di `src/server/services/reservations.ts`.

- Tamu harus login, lalu memesan dari halaman detail kamar. Satu akun hanya boleh punya satu reservasi yang berjalan.
- Reservasi Menunggu tidak menahan kamar. Setelah disetujui, kamar menjadi **Dipesan** sampai batas waktu yang diisi admin,
  dan tidak bisa dipakai kontrak orang lain.
- **Buat Kontrak** dari reservasi mengisi form kontrak otomatis. Saat disimpan, reservasi menjadi Jadi Kontrak dan akun tamu
  menjadi Penghuni.
- `GET /api/cron/expire-reservations` (17:00 UTC = 00:00 WIB) melepas kamar yang lewat batas waktu. Butuh `CRON_SECRET`.

## Janji Survey

- Tamu yang sudah login memilih tanggal & jam di `/survey/baru`; satu akun hanya boleh punya satu janji mendatang.
- Jam kunjungan, batas hari, dan jeda minimal diatur di `src/lib/validations/survey.ts` (`SURVEY_TIMES`, `SURVEY_LIMITS`).
  Satu jam hanya untuk satu kunjungan.
- Admin (`/admin/survey`): Konfirmasi (sekalian bisa menggeser jadwal), Batalkan dengan alasan, lalu Selesai / Tidak Hadir
  setelah waktunya tiba. Logikanya di `src/server/services/surveys.ts`.

## Pengumuman

- Admin (`/admin/pengumuman`): masa tampil, sematkan, draf, dan notifikasi ke penghuni dengan kontrak aktif.
- Penghuni melihat 3 teratas di Beranda dan semuanya di `/portal/pengumuman`.
- Notifikasi hanya terkirim untuk pengumuman yang langsung tayang saat disimpan; yang terjadwal muncul tanpa notifikasi.

## Komplain

Alur tiket: **Terkirim → Diproses → Selesai** (admin bisa membukanya lagi). Logikanya di `src/server/services/complaints.ts`.

- **Penghuni** (`/portal/komplain`): kirim komplain + maks. 4 foto (kamar otomatis dari kontrak aktif), berkomentar,
  membatalkan selama belum ditanggapi, dan memberi bintang setelah selesai.
- **Admin** (`/admin/komplain`): tentukan prioritas & penanggung jawab, balas, selesaikan (catatan wajib), atau buka lagi.
- Setiap perubahan status dan komentar tersimpan di riwayat tiket, dan pihak lain mendapat notifikasi.
  Di portal, nama admin ditampilkan sebagai "Pengelola".
- Foto komplain ada di folder privat `complaints/`: hanya bisa dibuka admin dan pelapornya.

## Tagihan & pembayaran penghuni (portal)

Penghuni membayar lewat transfer lalu mengirim bukti dari portal; admin memverifikasinya di **Keuangan → Pembayaran**.

1. **Tagihan Saya** (`/portal/tagihan`): total belum dibayar, daftar Belum Lunas & Riwayat. Draf tidak terlihat oleh penghuni.
2. **Detail Tagihan** (`/portal/tagihan/<id>`): rincian, status, riwayat pembayaran (termasuk alasan jika ditolak).
3. **Bayar Tagihan** (`/portal/tagihan/<id>/bayar`): rekening tujuan + form Kirim Bukti Transfer (foto wajib)
   → pembayaran **Menunggu Verifikasi**, admin mendapat notifikasi.
4. Admin **Verifikasi** (sisa tagihan berkurang, otomatis Lunas) atau **Tolak** + alasan → penghuni mendapat notifikasi.

Aturan: satu tagihan hanya boleh punya satu konfirmasi yang sedang diperiksa; selama belum diperiksa, penghuni bisa
membatalkannya lalu mengirim ulang. Nominal tidak boleh melebihi sisa tagihan (bayar sebagian boleh).

### Tagihan sewa otomatis

`GET /api/cron/generate-invoices` dijalankan sekali sehari dan menerbitkan tagihan sewa **3 hari sebelum jatuh tempo**
(`AUTO_INVOICE_DAYS_BEFORE` di `src/server/services/auto-invoices.ts`), langsung berstatus Belum Bayar, lalu mengirim
notifikasi ke penghuni. Aman dijalankan ulang; jika sempat tidak jalan beberapa hari, tagihan yang terlewat ikut dibuat.

- Isi `CRON_SECRET` di env (acak, min. 16 karakter). Tanpa itu endpoint menolak semua permintaan.
- **Vercel**: jadwal sudah ada di `vercel.json` (01:00 UTC = 08:00 WIB), header dikirim otomatis.
- **VPS**: pasang di crontab (jam mengikuti zona waktu server):
  `0 8 * * * curl -fsS -H "Authorization: Bearer <CRON_SECRET>" https://<domain>/api/cron/generate-invoices`

### Denda telat otomatis

`GET /api/cron/late-fees` dijalankan sekali sehari (02:00 UTC = 09:00 WIB; di VPS pasang crontab seperti di atas).
Tagihan yang lewat jatuh tempo ditandai **Terlambat**, lalu dendanya dihitung dari aturan di kontrak (jenis, nominal,
masa tenggang, batas maksimum) dan ditulis sebagai satu baris **Denda Keterlambatan** yang nilainya diperbarui tiap hari.

- Hari denda dihitung setelah masa tenggang. Denda dihitung ulang dari jatuh tempo, jadi aman jika cron terlewat / diulang.
- Hanya untuk kontrak **Aktif**. Selama ada pembayaran yang menunggu verifikasi, denda tidak bertambah.
- Admin mengubah atau menghapus baris denda lewat Ubah Tagihan → cron tidak menyentuh denda tagihan itu lagi.
- Penghuni mendapat notifikasi sekali, saat denda pertama kali dikenakan.

### Pengingat kontrak berakhir

`GET /api/cron/contract-reminders` dijalankan sekali sehari (03:00 UTC = 10:00 WIB; di VPS pasang crontab seperti di atas).
Penghuni dan semua admin aktif mendapat notifikasi **30, 14, 7, dan 1 hari** sebelum kontrak berakhir, lalu sekali lagi
sehari setelah berakhir. Logikanya di `src/server/services/contract-reminders.ts`.

- Hanya kontrak **Aktif** berdurasi tetap. Kontrak bulanan tidak diingatkan karena diperpanjang otomatis saat sewa dibayar.
- Tiap tahap terkirim sekali (tabel `contract_reminders`). Jika tanggal akhir kontrak diubah, pengingatnya mulai lagi.
- Cron terlewat → hanya tahap terbaru yang dikirim, tidak bertumpuk.
- Kontrak yang lewat tanggal akhir **tidak** diakhiri otomatis; admin yang memperpanjang atau mengakhirinya.

**Rekening tujuan** disimpan di tabel `settings`, key `payment.bankAccounts`
(`[{ "bankName", "accountNumber", "accountName" }]`, dibaca `getBankAccounts()` di `src/server/queries/settings.ts`).
Seed mengisi contoh rekening BCA; nanti diatur dari menu Pengaturan.
