"use client";

import { Tag } from "primereact/tag";
import { STATUS_MAP, type StatusKind, type StatusMeta } from "@/constants/status";

type StatusBadgeProps<K extends StatusKind> = {
  kind: K;
  value: keyof (typeof STATUS_MAP)[K];
  showIcon?: boolean;
  className?: string;
};

/**
 * Badge status konsisten untuk semua modul.
 * <StatusBadge kind="room" value="MAINTENANCE" />   → "Perbaikan" (kuning)
 * <StatusBadge kind="complaint" value="IN_PROGRESS" /> → "Diproses"
 */
export function StatusBadge<K extends StatusKind>({ kind, value, showIcon = false, className }: StatusBadgeProps<K>) {
  const meta = (STATUS_MAP[kind] as Record<string, StatusMeta>)[value as string];
  if (!meta) return <Tag value={String(value)} severity="secondary" className={className} />;

  return (
    <Tag
      value={meta.label}
      severity={meta.severity}
      icon={showIcon ? meta.icon : undefined}
      className={className}
      rounded
    />
  );
}
