// Temsili kulüp verileri. Supabase entegrasyonu yapıldığında gerçek sorgularla değiştirilecek.
import type { Tone } from "@/components/ui/tone";

export type SpeakerStatus = "onaylandi" | "gorusuluyor" | "davet-edildi";

export const speakerStatusMeta: Record<SpeakerStatus, { label: string; tone: Tone }> = {
  onaylandi: { label: "Katılımı Onaylandı", tone: "success" },
  gorusuluyor: { label: "Görüşülüyor", tone: "warning" },
  "davet-edildi": { label: "Davet Edildi", tone: "info" },
};

export type Speaker = {
  id: string;
  name: string;
  initials: string;
  title: string;
  company: string;
  topic: string;
  event?: string;
  email: string;
  status: SpeakerStatus;
};

export const speakers: Speaker[] = [
  {
    id: "s1",
    name: "Selin Kaya",
    initials: "SK",
    title: "Kıdemli Ürün Yöneticisi",
    company: "Nova Yazılım",
    topic: "Ürün yönetiminde kariyer yolları",
    event: "Kariyer Günleri 2026",
    email: "selin.kaya@example.com",
    status: "onaylandi",
  },
  {
    id: "s2",
    name: "Burak Aydın",
    initials: "BA",
    title: "Makine Öğrenmesi Mühendisi",
    company: "Veriyol Teknoloji",
    topic: "Yapay zekâ projelerinde ilk adımlar",
    event: "Sektör Buluşması: Yazılım",
    email: "burak.aydin@example.com",
    status: "onaylandi",
  },
  {
    id: "s3",
    name: "Deniz Şahin",
    initials: "DŞ",
    title: "İnsan Kaynakları Direktörü",
    company: "Karadeniz Holding",
    topic: "Mülakatta öne çıkmanın yolları",
    event: "Mülakat Simülasyonu",
    email: "deniz.sahin@example.com",
    status: "gorusuluyor",
  },
  {
    id: "s4",
    name: "Ayşe Korkmaz",
    initials: "AK",
    title: "Kurucu Ortak",
    company: "Filiz Girişim",
    topic: "Öğrenciyken girişim kurmak",
    email: "ayse.korkmaz@example.com",
    status: "davet-edildi",
  },
  {
    id: "s5",
    name: "Emre Çelik",
    initials: "EÇ",
    title: "Kariyer Koçu",
    company: "Bağımsız",
    topic: "Etkili CV ve LinkedIn profili",
    event: "CV ve LinkedIn Atölyesi",
    email: "emre.celik@example.com",
    status: "onaylandi",
  },
  {
    id: "s6",
    name: "Zehra Öztürk",
    initials: "ZÖ",
    title: "Bulut Mimarı",
    company: "Bulutçu A.Ş.",
    topic: "Bulut teknolojilerinde kariyer",
    email: "zehra.ozturk@example.com",
    status: "gorusuluyor",
  },
];

export type EventStatus = "kayit-acik" | "planlaniyor" | "tamamlandi";

export const eventStatusMeta: Record<EventStatus, { label: string; tone: Tone }> = {
  "kayit-acik": { label: "Kayıt Açık", tone: "success" },
  planlaniyor: { label: "Planlanıyor", tone: "info" },
  tamamlandi: { label: "Tamamlandı", tone: "neutral" },
};

export type ClubEvent = {
  id: string;
  title: string;
  description: string;
  startsAt: string;
  location: string;
  speaker?: string;
  registered: number;
  capacity: number;
  status: EventStatus;
};

export const events: ClubEvent[] = [
  {
    id: "e1",
    title: "Kariyer Günleri 2026",
    description: "Sektör profesyonelleriyle paneller, şirket stantları ve birebir kariyer görüşmeleri.",
    startsAt: "2026-12-12T13:30:00+03:00",
    location: "Kutlubey Kampüsü Konferans Salonu",
    speaker: "Selin Kaya",
    registered: 186,
    capacity: 250,
    status: "kayit-acik",
  },
  {
    id: "e2",
    title: "CV ve LinkedIn Atölyesi",
    description: "Katılımcıların CV ve LinkedIn profillerini birebir geri bildirimle güçlendirdiği uygulamalı atölye.",
    startsAt: "2026-12-16T15:00:00+03:00",
    location: "Mühendislik Fakültesi B-204",
    speaker: "Emre Çelik",
    registered: 42,
    capacity: 60,
    status: "kayit-acik",
  },
  {
    id: "e3",
    title: "Sektör Buluşması: Yazılım",
    description: "Yazılım sektöründe çalışan mezunlarla çevrim içi soru-cevap oturumu.",
    startsAt: "2026-12-19T14:00:00+03:00",
    location: "Çevrim içi · Zoom",
    speaker: "Burak Aydın",
    registered: 128,
    capacity: 300,
    status: "kayit-acik",
  },
  {
    id: "e4",
    title: "Mülakat Simülasyonu",
    description: "İK profesyonelleriyle gerçek mülakat koşullarında birebir prova.",
    startsAt: "2026-12-23T10:00:00+03:00",
    location: "Kariyer Merkezi",
    speaker: "Deniz Şahin",
    registered: 27,
    capacity: 30,
    status: "planlaniyor",
  },
  {
    id: "e5",
    title: "Mülakat Simülasyonu (Kasım)",
    description: "Dönemin ilk mülakat simülasyonu.",
    startsAt: "2026-11-25T10:00:00+03:00",
    location: "Kariyer Merkezi",
    registered: 30,
    capacity: 30,
    status: "tamamlandi",
  },
];

export type SponsorTier = "ana" | "altin" | "destekci";
export type SponsorStatus = "aktif" | "gorusmede" | "teklif-gonderildi";

export const sponsorTierLabels: Record<SponsorTier, string> = {
  ana: "Ana Sponsor",
  altin: "Altın Sponsor",
  destekci: "Destekçi",
};

export const sponsorStatusMeta: Record<SponsorStatus, { label: string; tone: Tone }> = {
  aktif: { label: "Aktif", tone: "success" },
  gorusmede: { label: "Görüşmede", tone: "warning" },
  "teklif-gonderildi": { label: "Teklif Gönderildi", tone: "info" },
};

export type Sponsor = {
  id: string;
  name: string;
  sector: string;
  tier: SponsorTier;
  contribution: string;
  contact: string;
  status: SponsorStatus;
};

export const sponsors: Sponsor[] = [
  {
    id: "sp1",
    name: "Nova Yazılım",
    sector: "Yazılım",
    tier: "ana",
    contribution: "Kariyer Günleri ana sponsorluğu",
    contact: "Selin Kaya",
    status: "aktif",
  },
  {
    id: "sp2",
    name: "Veriyol Teknoloji",
    sector: "Veri ve Yapay Zekâ",
    tier: "altin",
    contribution: "Atölye ikramları ve ödüller",
    contact: "Burak Aydın",
    status: "aktif",
  },
  {
    id: "sp3",
    name: "Karadeniz Holding",
    sector: "Sanayi",
    tier: "altin",
    contribution: "Mülakat simülasyonu için İK ekibi",
    contact: "Deniz Şahin",
    status: "gorusmede",
  },
  {
    id: "sp4",
    name: "Bulutçu A.Ş.",
    sector: "Bulut Hizmetleri",
    tier: "destekci",
    contribution: "Öğrencilere bulut kredisi",
    contact: "Zehra Öztürk",
    status: "teklif-gonderildi",
  },
  {
    id: "sp5",
    name: "Filiz Girişim",
    sector: "Girişim Sermayesi",
    tier: "destekci",
    contribution: "Girişimcilik paneli desteği",
    contact: "Ayşe Korkmaz",
    status: "gorusmede",
  },
];
