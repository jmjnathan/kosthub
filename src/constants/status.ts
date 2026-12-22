import type {
  ComplaintPriority,
  ComplaintStatus,
  DepositStatus,
  Gender,
  InvoiceItemType,
  InvoiceStatus,
  LateFeeType,
  LeaseStatus,
  OccupantGender,
  PaymentMethod,
  PaymentStatus,
  ReservationStatus,
  RoomStatus,
  SurveyStatus,
} from "@prisma/client";
import type { TagProps } from "primereact/tag";

export type StatusMeta = { label: string; severity: TagProps["severity"]; icon?: string };

// Label Bahasa Indonesia + warna Tag untuk setiap enum status di schema.prisma
export const ROOM_STATUS: Record<RoomStatus, StatusMeta> = {
  AVAILABLE: { label: "Tersedia", severity: "success", icon: "pi pi-check-circle" },
  OCCUPIED: { label: "Terisi", severity: "info", icon: "pi pi-user" },
  MAINTENANCE: { label: "Perbaikan", severity: "danger", icon: "pi pi-wrench" },
  RESERVED: { label: "Dipesan", severity: "secondary", icon: "pi pi-bookmark" },
};

/** Status data master (tipe kamar, fasilitas, kategori, aturan): kolom isActive */
export type ActiveStatus = "ACTIVE" | "INACTIVE";
export const ACTIVE_STATUS: Record<ActiveStatus, StatusMeta> = {
  ACTIVE: { label: "Aktif", severity: "success" },
  INACTIVE: { label: "Nonaktif", severity: "secondary" },
};
export const toActiveStatus = (isActive: boolean): ActiveStatus => (isActive ? "ACTIVE" : "INACTIVE");

/** Jenis fasilitas: di dalam kamar atau dipakai bersama (dapur, parkir) */
export type FacilityKind = "IN_ROOM" | "SHARED";
export const FACILITY_KIND: Record<FacilityKind, string> = {
  IN_ROOM: "Dalam Kamar",
  SHARED: "Fasilitas Bersama",
};

/** Peruntukan kamar (kos putra / putri / campur) */
export const OCCUPANT_GENDER: Record<OccupantGender, string> = {
  MALE: "Putra",
  FEMALE: "Putri",
  MIXED: "Campur",
};

export const LEASE_STATUS: Record<LeaseStatus, StatusMeta> = {
  PENDING: { label: "Menunggu", severity: "secondary" },
  ACTIVE: { label: "Aktif", severity: "success" },
  ENDED: { label: "Selesai", severity: "info" },
  TERMINATED: { label: "Diputus", severity: "danger" },
};

/** Keadaan kontrak seorang penghuni (kolom di tabel Penghuni) */
export type TenantLeaseState = "ACTIVE" | "PENDING" | "NONE";
export const TENANT_LEASE_STATE: Record<TenantLeaseState, StatusMeta> = {
  ACTIVE: { label: "Kontrak Aktif", severity: "success" },
  PENDING: { label: "Menunggu Masuk", severity: "warning" },
  NONE: { label: "Tanpa Kontrak", severity: "secondary" },
};

export const DEPOSIT_STATUS: Record<DepositStatus, StatusMeta> = {
  UNPAID: { label: "Belum Dibayar", severity: "danger" },
  HELD: { label: "Dipegang Pengelola", severity: "info" },
  PARTIALLY_REFUNDED: { label: "Dikembalikan Sebagian", severity: "warning" },
  REFUNDED: { label: "Dikembalikan", severity: "success" },
  FORFEITED: { label: "Hangus", severity: "secondary" },
};

/** Jenis kelamin penghuni */
export const GENDER: Record<Gender, string> = {
  MALE: "Laki-laki",
  FEMALE: "Perempuan",
};

/** Cara hitung denda keterlambatan bayar */
export const LATE_FEE_TYPE: Record<LateFeeType, string> = {
  PER_DAY: "Per hari terlambat",
  FIXED: "Sekali, nominal tetap",
  PERCENTAGE: "Persen dari tagihan",
};

export const INVOICE_STATUS: Record<InvoiceStatus, StatusMeta> = {
  DRAFT: { label: "Draf", severity: "secondary" },
  UNPAID: { label: "Belum Bayar", severity: "danger" },
  PARTIALLY_PAID: { label: "Dibayar Sebagian", severity: "info" },
  PAID: { label: "Lunas", severity: "success" },
  OVERDUE: { label: "Terlambat", severity: "danger" },
  VOID: { label: "Dibatalkan", severity: "secondary" },
};

/** Jenis baris rincian tagihan */
export const INVOICE_ITEM_TYPE: Record<InvoiceItemType, string> = {
  RENT: "Sewa Kamar",
  UTILITY: "Listrik / Air",
  SERVICE: "Layanan",
  DEPOSIT: "Deposit",
  LATE_FEE: "Denda Keterlambatan",
  DISCOUNT: "Diskon / Potongan",
  OTHER: "Lainnya",
};

export const PAYMENT_METHOD: Record<PaymentMethod, string> = {
  BANK_TRANSFER: "Transfer Bank",
  CASH: "Tunai",
  PAYMENT_GATEWAY: "Pembayaran Online",
};

export const PAYMENT_STATUS: Record<PaymentStatus, StatusMeta> = {
  PENDING: { label: "Menunggu Pembayaran", severity: "secondary" },
  AWAITING_VERIFICATION: { label: "Menunggu Verifikasi", severity: "warning" },
  VERIFIED: { label: "Terverifikasi", severity: "success" },
  REJECTED: { label: "Ditolak", severity: "danger" },
  EXPIRED: { label: "Kedaluwarsa", severity: "secondary" },
  FAILED: { label: "Gagal", severity: "danger" },
  REFUNDED: { label: "Dikembalikan", severity: "info" },
};

export const COMPLAINT_STATUS: Record<ComplaintStatus, StatusMeta> = {
  SUBMITTED: { label: "Terkirim", severity: "info", icon: "pi pi-send" },
  IN_PROGRESS: { label: "Diproses", severity: "warning", icon: "pi pi-spin pi-cog" },
  RESOLVED: { label: "Selesai", severity: "success", icon: "pi pi-check" },
};

export const COMPLAINT_PRIORITY: Record<ComplaintPriority, StatusMeta> = {
  LOW: { label: "Rendah", severity: "secondary" },
  MEDIUM: { label: "Sedang", severity: "info" },
  HIGH: { label: "Tinggi", severity: "warning" },
  URGENT: { label: "Mendesak", severity: "danger" },
};

export const RESERVATION_STATUS: Record<ReservationStatus, StatusMeta> = {
  PENDING: { label: "Menunggu", severity: "warning" },
  APPROVED: { label: "Disetujui", severity: "success" },
  REJECTED: { label: "Ditolak", severity: "danger" },
  CANCELLED: { label: "Dibatalkan", severity: "secondary" },
  EXPIRED: { label: "Kedaluwarsa", severity: "secondary" },
  CONVERTED: { label: "Jadi Kontrak", severity: "info" },
};

export const SURVEY_STATUS: Record<SurveyStatus, StatusMeta> = {
  REQUESTED: { label: "Diajukan", severity: "warning" },
  CONFIRMED: { label: "Dikonfirmasi", severity: "info" },
  COMPLETED: { label: "Selesai", severity: "success" },
  CANCELLED: { label: "Dibatalkan", severity: "secondary" },
  NO_SHOW: { label: "Tidak Hadir", severity: "danger" },
};

/** Keadaan pengumuman; dihitung dari isPublished + masa tampil */
export type AnnouncementState = "LIVE" | "SCHEDULED" | "ENDED" | "DRAFT";
export const ANNOUNCEMENT_STATE: Record<AnnouncementState, StatusMeta> = {
  LIVE: { label: "Tayang", severity: "success" },
  SCHEDULED: { label: "Terjadwal", severity: "info" },
  ENDED: { label: "Berakhir", severity: "secondary" },
  DRAFT: { label: "Draf", severity: "warning" },
};

export const STATUS_MAP = {
  active: ACTIVE_STATUS,
  room: ROOM_STATUS,
  lease: LEASE_STATUS,
  tenantLease: TENANT_LEASE_STATE,
  deposit: DEPOSIT_STATUS,
  invoice: INVOICE_STATUS,
  payment: PAYMENT_STATUS,
  complaint: COMPLAINT_STATUS,
  complaintPriority: COMPLAINT_PRIORITY,
  reservation: RESERVATION_STATUS,
  survey: SURVEY_STATUS,
  announcement: ANNOUNCEMENT_STATE,
} as const;

export type StatusKind = keyof typeof STATUS_MAP;
