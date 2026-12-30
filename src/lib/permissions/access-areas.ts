import type { AppRole } from "@/types/database";
import { ROLE_PERMISSIONS, type Permission } from "./matrix";

/** Roles whose access the Super Admin can set. The Super Admin always has every access. */
export const EDITABLE_ROLES = ["chairman", "treasurer", "moderator", "admin", "event_officer"] as const;
export type EditableRole = (typeof EDITABLE_ROLES)[number];

export const ROLE_LABELS: Record<AppRole, string> = {
  super_admin: "Super Admin",
  chairman: "Ketua",
  treasurer: "Bendahara",
  moderator: "Moderator",
  admin: "Admin",
  event_officer: "Petugas Event",
  member: "Anggota",
};

export interface AccessArea {
  permission: Permission;
  label: string;
  hint: string;
}

/** Everything that can be switched on or off for a role */
export const ACCESS_GROUPS: { title: string; areas: AccessArea[] }[] = [
  {
    title: "Anggota",
    areas: [
      { permission: "approve_applications", label: "Pendaftaran", hint: "Melihat data pendaftar, menyetujui, dan menolak" },
      { permission: "manage_members", label: "Database anggota", hint: "Melihat, mengubah, dan menghapus data anggota" },
      { permission: "manage_accounts", label: "Kata sandi dan email", hint: "Bisa dipakai untuk masuk sebagai anggota atau pengurus lain, kecuali Super Admin" },
    ],
  },
  {
    title: "Keuangan",
    areas: [
      { permission: "view_financial_reports", label: "Lihat kas", hint: "Membuka buku kas, bukti bayar, dan laporan event" },
      { permission: "manage_finance", label: "Kelola kas", hint: "Mencatat, mengubah, dan menghapus transaksi, serta memverifikasi pembayaran" },
      { permission: "manage_bank_accounts", label: "Nomor rekening", hint: "Mengganti rekening tujuan iuran di Pengaturan Portal" },
    ],
  },
  {
    title: "Event",
    areas: [
      { permission: "manage_events", label: "Kelola event", hint: "Membuat, mengubah, dan menghapus event" },
      { permission: "checkin_attendance", label: "Presensi", hint: "Mencatat kehadiran peserta" },
    ],
  },
  {
    title: "Konten",
    areas: [
      { permission: "publish_news", label: "Berita dan pengumuman", hint: "Termasuk slider beranda" },
      { permission: "manage_gallery", label: "Galeri", hint: "Mengelola album dan foto" },
      { permission: "manage_sponsors", label: "Sponsor", hint: "Mengelola sponsor dan pengajuan mitra" },
      { permission: "manage_positions", label: "Profil organisasi", hint: "Visi, misi, SOP, dan dewan pengurus" },
    ],
  },
  {
    title: "Forum dan chat",
    areas: [
      { permission: "moderate_forum", label: "Moderasi forum", hint: "Menyematkan, mengunci, dan menghapus topik" },
      { permission: "moderate_chat", label: "Moderasi chat", hint: "Menangani laporan dan membisukan anggota" },
      { permission: "manage_chat", label: "Channel chat", hint: "Membuat, mengunci, dan menghapus channel" },
    ],
  },
  {
    title: "Sistem",
    areas: [
      { permission: "manage_settings", label: "Pengaturan portal dan SEO", hint: "Kecuali nomor rekening" },
      { permission: "view_audit_logs", label: "Audit log", hint: "Melihat catatan tindakan pengurus" },
    ],
  },
];

const AREAS = ACCESS_GROUPS.flatMap((group) => group.areas);
export const ASSIGNABLE: Permission[] = AREAS.map((area) => area.permission);

export function areaLabel(permission: Permission): string {
  return AREAS.find((area) => area.permission === permission)?.label ?? permission;
}

/** Access that makes no sense without another one */
const NEEDS: Partial<Record<Permission, Permission>> = {
  manage_finance: "view_financial_reports",
  manage_events: "checkin_attendance",
  manage_chat: "moderate_chat",
};

export function withNeeded(permissions: Permission[]): Permission[] {
  return [...new Set(permissions.flatMap((p) => (NEEDS[p] ? [p, NEEDS[p]] : [p])))];
}

/** What the switches of a role become when one of them is changed */
export function switchAccess(current: Permission[], permission: Permission, on: boolean): Permission[] {
  if (on) return withNeeded([...current, permission]);
  return current.filter((p) => p !== permission && NEEDS[p] !== permission);
}

/** Access per role as saved by the Super Admin. A role that was never saved keeps its default. */
export type RoleAccess = Partial<Record<AppRole, Permission[]>>;

export function assignableOf(role: AppRole, saved: RoleAccess): Permission[] {
  const chosen = saved[role] ?? ROLE_PERMISSIONS[role] ?? [];
  return withNeeded(chosen.filter((p) => ASSIGNABLE.includes(p)));
}

/**
 * Everything a person with these roles may do. `saved` is null when it could not be read: then
 * only the Super Admin keeps the access that can be switched off.
 */
export function permissionsOf(roles: AppRole[], saved: RoleAccess | null): Permission[] {
  if (roles.includes("super_admin")) return [...new Set([...ROLE_PERMISSIONS.super_admin, ...ASSIGNABLE])];
  return [
    ...new Set(
      roles.flatMap((role) => [
        ...(ROLE_PERMISSIONS[role] ?? []).filter((p) => !ASSIGNABLE.includes(p)),
        ...(saved ? assignableOf(role, saved) : []),
      ])
    ),
  ];
}
