# KostHub — Sistem Administrasi Kos

Aplikasi web untuk mengelola kos: kamar, penghuni, kontrak, tagihan, pembayaran, komplain, dan katalog kamar untuk calon penghuni.

## Tech stack

- **Next.js 15** (App Router) + TypeScript
- **PrimeReact + PrimeFlex**, tema Marian Blue `#2B4593`, font Inter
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

## Membuat menu admin baru

Ikuti pola **Manajemen Kamar** (lihat komentar di `src/components/crud/ResourceTable.tsx`):

1. `src/server/queries/<menu>.ts`: ambil data
2. `src/server/actions/<menu>.ts`: aksi hapus/simpan (`requireRole("ADMIN")` + `logActivity`)
3. `src/components/admin/XxxTable.tsx`: definisi kolom + `<ResourceTable />`
4. `src/app/admin/<menu>/page.tsx`: ambil data lalu render tabel
