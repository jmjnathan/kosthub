/**
 * Data awal untuk development: `npm run db:seed`
 * Aman dijalankan berulang (upsert). JANGAN dipakai untuk produksi — password contoh.
 */
import { PrismaClient, type RoomStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DEV_ACCOUNTS = {
  admin: { username: "admin", email: "admin@kos.local", password: "admin12345", name: "Admin" },
  tenant: { username: "ahmad", email: "ahmad@kos.local", password: "penghuni123", name: "Ahmad Fauzi" },
};

async function main() {
  // ---------- Users ----------
  const admin = await prisma.user.upsert({
    where: { email: DEV_ACCOUNTS.admin.email },
    update: { username: DEV_ACCOUNTS.admin.username },
    create: {
      username: DEV_ACCOUNTS.admin.username,
      email: DEV_ACCOUNTS.admin.email,
      name: DEV_ACCOUNTS.admin.name,
      role: "ADMIN",
      passwordHash: await bcrypt.hash(DEV_ACCOUNTS.admin.password, 12),
    },
  });

  const tenant = await prisma.user.upsert({
    where: { email: DEV_ACCOUNTS.tenant.email },
    update: { username: DEV_ACCOUNTS.tenant.username },
    create: {
      username: DEV_ACCOUNTS.tenant.username,
      email: DEV_ACCOUNTS.tenant.email,
      name: DEV_ACCOUNTS.tenant.name,
      phone: "081234567890",
      role: "TENANT",
      passwordHash: await bcrypt.hash(DEV_ACCOUNTS.tenant.password, 12),
      tenantProfile: {
        create: {
          gender: "MALE",
          occupation: "Mahasiswa",
          emergencyContactName: "Siti (Ibu)",
          emergencyContactPhone: "081298765432",
          emergencyContactRelation: "Orang tua",
        },
      },
    },
  });

  // ---------- Master data ----------
  const facilityData = [
    { name: "AC", icon: "pi pi-sun" },
    { name: "WiFi", icon: "pi pi-wifi" },
    { name: "Kamar Mandi Dalam", icon: "pi pi-home" },
    { name: "Kasur", icon: "pi pi-moon" },
    { name: "Lemari", icon: "pi pi-box" },
    { name: "Meja Belajar", icon: "pi pi-desktop" },
    { name: "Dapur Bersama", icon: "pi pi-shop", isShared: true },
    { name: "Parkir Motor", icon: "pi pi-car", isShared: true },
  ];
  for (const [i, f] of facilityData.entries()) {
    await prisma.facility.upsert({ where: { name: f.name }, update: {}, create: { ...f, sortOrder: i } });
  }

  const roomTypes = [
    { slug: "standard", name: "Standard", basePrice: 1_200_000, sizeSqm: 9, facilities: ["WiFi", "Kasur", "Lemari"] },
    { slug: "deluxe", name: "Deluxe", basePrice: 1_500_000, sizeSqm: 12, facilities: ["AC", "WiFi", "Kamar Mandi Dalam", "Kasur", "Lemari"] },
    { slug: "vip", name: "VIP", basePrice: 2_200_000, sizeSqm: 16, facilities: ["AC", "WiFi", "Kamar Mandi Dalam", "Kasur", "Lemari", "Meja Belajar"] },
  ];
  const typeIds: Record<string, string> = {};
  for (const [i, t] of roomTypes.entries()) {
    const rt = await prisma.roomType.upsert({
      where: { slug: t.slug },
      update: {},
      create: {
        slug: t.slug,
        name: t.name,
        basePrice: t.basePrice,
        sizeSqm: t.sizeSqm,
        sortOrder: i,
        facilities: { connect: t.facilities.map((name) => ({ name })) },
      },
    });
    typeIds[t.slug] = rt.id;
  }

  for (const [i, name] of ["AC", "Air", "Listrik", "Internet", "Kebersihan", "Lainnya"].entries()) {
    await prisma.complaintCategory.upsert({ where: { name }, update: {}, create: { name, sortOrder: i } });
  }
  for (const [i, name] of ["Listrik", "Air", "Internet", "Gaji", "Perawatan", "Kebersihan"].entries()) {
    await prisma.expenseCategory.upsert({ where: { name }, update: {}, create: { name, sortOrder: i } });
  }

  // ---------- Kamar: 20 kamar, 18 terisi, 1 tersedia, 1 perbaikan (seperti desain) ----------
  const rooms: { code: string; type: string; floor: number; status: RoomStatus }[] = [
    ...Array.from({ length: 10 }, (_, i) => ({ code: `${101 + i}`, type: "standard", floor: 1, status: "OCCUPIED" as RoomStatus })),
    ...Array.from({ length: 6 }, (_, i) => ({ code: `${201 + i}`, type: "deluxe", floor: 2, status: "OCCUPIED" as RoomStatus })),
    ...Array.from({ length: 4 }, (_, i) => ({ code: `${301 + i}`, type: "vip", floor: 3, status: "OCCUPIED" as RoomStatus })),
  ];
  rooms.find((r) => r.code === "105")!.status = "AVAILABLE";
  rooms.find((r) => r.code === "203")!.status = "MAINTENANCE";

  for (const r of rooms) {
    await prisma.room.upsert({
      where: { code: r.code },
      update: {},
      create: { code: r.code, floor: r.floor, status: r.status, roomTypeId: typeIds[r.type], occupantGender: "MIXED" },
    });
  }

  // ---------- Kontrak, tagihan, komplain untuk Ahmad di kamar 102 ----------
  // Kamar 102 sudah di-upgrade (AC) sehingga harganya di atas tipe Standard
  const room102 = await prisma.room.update({ where: { code: "102" }, data: { priceOverride: 1_500_000 } });
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  // Kolom @db.Date wajib 00:00 UTC; kalau pakai jam lokal WIB, tanggal mundur 1 hari
  const day = (monthOffset: number, d: number) => new Date(Date.UTC(y, m + monthOffset, d));
  const start = day(-2, 1);
  const end = day(10, 0);

  const lease = await prisma.lease.upsert({
    where: { contractNumber: "KTR-0001" },
    update: { startDate: start, endDate: end },
    create: {
      contractNumber: "KTR-0001",
      tenantId: tenant.id,
      roomId: room102.id,
      startDate: start,
      endDate: end,
      durationMonths: 12,
      monthlyRent: 1_500_000,
      billingDay: 10,
      gracePeriodDays: 5,
      lateFeeType: "PER_DAY",
      lateFeeAmount: 10_000,
      status: "ACTIVE",
      signedAt: start,
      deposit: { create: { amount: 1_500_000, status: "HELD", receivedAt: start } },
    },
  });

  const periodStart = day(0, 1);
  const ym = `${y}/${String(m + 1).padStart(2, "0")}`;
  await prisma.invoice.upsert({
    where: { invoiceNumber: `INV/${ym}/0001` },
    update: { periodStart, periodEnd: day(1, 0), issueDate: periodStart, dueDate: day(0, 15) },
    create: {
      invoiceNumber: `INV/${ym}/0001`,
      leaseId: lease.id,
      tenantId: tenant.id,
      periodStart,
      periodEnd: day(1, 0),
      issueDate: periodStart,
      dueDate: day(0, 15),
      status: "UNPAID",
      subtotal: 1_500_000,
      total: 1_500_000,
      isAutoGenerated: true,
      items: { create: [{ type: "RENT", description: "Sewa kamar 102", unitPrice: 1_500_000, amount: 1_500_000 }] },
    },
  });

  const acCategory = await prisma.complaintCategory.findUniqueOrThrow({ where: { name: "AC" } });
  await prisma.complaint.upsert({
    where: { ticketNumber: "TKT-0001" },
    update: {},
    create: {
      ticketNumber: "TKT-0001",
      reporterId: tenant.id,
      roomId: room102.id,
      categoryId: acCategory.id,
      title: "AC Kurang Dingin",
      description: "AC di kamar 102 tidak dingin sejak dua hari lalu.",
      status: "IN_PROGRESS",
      priority: "MEDIUM",
      updates: {
        create: [
          { authorId: tenant.id, toStatus: "SUBMITTED", note: "Laporan dibuat" },
          { authorId: admin.id, fromStatus: "SUBMITTED", toStatus: "IN_PROGRESS", note: "Teknisi dijadwalkan besok" },
        ],
      },
    },
  });

  // Rekening tujuan transfer di portal penghuni (contoh; ganti lewat Pengaturan)
  await prisma.setting.upsert({
    where: { key: "payment.bankAccounts" },
    update: {},
    create: {
      key: "payment.bankAccounts",
      description: "Rekening tujuan transfer sewa",
      value: [{ bankName: "BCA", accountNumber: "1234567890", accountName: "Kos Stella Maris" }],
    },
  });

  if ((await prisma.announcement.count()) === 0) {
    await prisma.announcement.create({
      data: {
        title: "Pemberitahuan",
        content: "Jadwal Pembersihan AC mulai jam 09.00 besok pagi",
        isPinned: true,
        authorId: admin.id,
      },
    });
  }

  if ((await prisma.termsVersion.count()) === 0) {
    await prisma.termsVersion.create({
      data: {
        version: "2026.1",
        title: "Syarat & Ketentuan Sewa Kamar",
        content: "1. Pembayaran sewa paling lambat tanggal jatuh tempo.\n2. Deposit dikembalikan saat keluar setelah dikurangi kerusakan.",
        isActive: true,
        effectiveAt: new Date(),
      },
    });
  }

  console.log("Seed selesai. Akun development:");
  console.table(Object.values(DEV_ACCOUNTS).map(({ username, password }) => ({ username, password })));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
