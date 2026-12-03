import type { IconName } from "@/components/ui/icon";

export type NavItem = {
  label: string;
  href: string;
  icon: IconName;
  showPendingCount?: boolean;
};

export const navigation: NavItem[] = [
  { label: "Genel Bakış", href: "/", icon: "dashboard" },
  { label: "Teknoloji Haberleri", href: "/haberler", icon: "newspaper" },
  { label: "İçerik Stüdyosu", href: "/icerik-studyosu", icon: "pen-square" },
  { label: "Yayın Takvimi", href: "/yayin-takvimi", icon: "calendar" },
  { label: "Onay Merkezi", href: "/onay-merkezi", icon: "shield-check", showPendingCount: true },
  { label: "Konuşmacılar", href: "/konusmacilar", icon: "mic" },
  { label: "Etkinlikler", href: "/etkinlikler", icon: "ticket" },
  { label: "Sponsorlar", href: "/sponsorlar", icon: "award" },
  { label: "Ayarlar", href: "/ayarlar", icon: "settings" },
];
