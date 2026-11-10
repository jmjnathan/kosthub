import type {
  ComplaintStatus,
  InvoiceStatus,
  LeaseStatus,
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

export const LEASE_STATUS: Record<LeaseStatus, StatusMeta> = {
  PENDING: { label: "Menunggu", severity: "secondary" },
  ACTIVE: { label: "Aktif", severity: "success" },
  ENDED: { label: "Selesai", severity: "info" },
  TERMINATED: { label: "Diputus", severity: "danger" },
};

export const INVOICE_STATUS: Record<InvoiceStatus, StatusMeta> = {
  DRAFT: { label: "Draf", severity: "secondary" },
  UNPAID: { label: "Belum Bayar", severity: "danger" },
  PARTIALLY_PAID: { label: "Dibayar Sebagian", severity: "info" },
  PAID: { label: "Lunas", severity: "success" },
  OVERDUE: { label: "Terlambat", severity: "danger" },
  VOID: { label: "Dibatalkan", severity: "secondary" },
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

export const STATUS_MAP = {
  room: ROOM_STATUS,
  lease: LEASE_STATUS,
  invoice: INVOICE_STATUS,
  payment: PAYMENT_STATUS,
  complaint: COMPLAINT_STATUS,
  reservation: RESERVATION_STATUS,
  survey: SURVEY_STATUS,
} as const;

export type StatusKind = keyof typeof STATUS_MAP;
