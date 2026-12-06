import type { IconName } from "@/components/ui/icon";
import { can, type Permission, type Role } from "@/lib/auth/roles";

export type NavItem = {
  label: string;
  href: string;
  icon: IconName;
  showPendingCount?: boolean;
  permission?: Permission;
};

export const navigation: NavItem[] = [
  { label: "Genel Bakış", href: "/", icon: "dashboard" },
  { label: "Teknoloji Haberleri", href: "/haberler", icon: "newspaper" },
  {
    label: "Haber Kaynakları",
    href: "/haber-kaynaklari",
    icon: "rss",
    permission: "news_sources.manage",
  },
  {
    label: "İçerik Stüdyosu",
    href: "/icerik-studyosu",
    icon: "pen-square",
    permission: "content.create",
  },
  { label: "Yayın Takvimi", href: "/yayin-takvimi", icon: "calendar" },
  {
    label: "Onay Merkezi",
    href: "/onay-merkezi",
    icon: "shield-check",
    showPendingCount: true,
  },
  { label: "Konuşmacılar", href: "/konusmacilar", icon: "mic" },
  { label: "Etkinlikler", href: "/etkinlikler", icon: "ticket" },
  { label: "Sponsorlar", href: "/sponsorlar", icon: "award" },
  {
    label: "Denetim Kaydı",
    href: "/denetim-kaydi",
    icon: "clock",
    permission: "audit.view",
  },
  { label: "Ayarlar", href: "/ayarlar", icon: "settings" },
];

/** Rol bilinmiyorsa (oturum yüklenirken) yalnızca herkese açık öğeler döner; asıl yetki kontrolü sunucudadır. */
export function navigationFor(role?: Role) {
  return navigation.filter(
    (item) =>
      !item.permission || (role !== undefined && can(role, item.permission)),
  );
}
