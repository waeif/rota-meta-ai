// Temsili gönderi verileri. Supabase entegrasyonu yapıldığında gerçek sorgularla değiştirilecek.
import type { Tone } from "@/components/ui/tone";

export type PostStatus = "taslak" | "onay-bekliyor" | "planlandi" | "yayinlandi" | "reddedildi";
export type PostSource = "ai-haber" | "manuel";
export type PostFormat = "tekli" | "carousel";

export const postStatusMeta: Record<PostStatus, { label: string; tone: Tone }> = {
  taslak: { label: "Taslak", tone: "neutral" },
  "onay-bekliyor": { label: "Onay Bekliyor", tone: "warning" },
  planlandi: { label: "Planlandı", tone: "info" },
  yayinlandi: { label: "Yayınlandı", tone: "success" },
  reddedildi: { label: "Reddedildi", tone: "danger" },
};

export const postSourceLabels: Record<PostSource, string> = {
  "ai-haber": "AI Haber",
  manuel: "Manuel",
};

export const postFormatLabels: Record<PostFormat, string> = {
  tekli: "Tekli Gönderi",
  carousel: "Carousel",
};

export type Post = {
  id: string;
  title: string;
  caption: string;
  hashtags: string[];
  format: PostFormat;
  slideCount: number;
  status: PostStatus;
  source: PostSource;
  newsId?: string;
  author: string;
  createdAt: string;
  /** Planlanan, önerilen ya da gerçekleşen yayın zamanı */
  publishAt: string;
};

export const posts: Post[] = [
  {
    id: "p1",
    title: "Teknoloji şirketlerinden AI odaklı staj programları",
    caption:
      "Yaz stajı arayanlar için güzel haber: teknoloji şirketleri yapay zekâ ve veri bilimi odaklı staj kontenjanlarını artırıyor.\n\nBaşvuru sürecine nasıl hazırlanabileceğini kaydırarak öğren.",
    hashtags: ["#staj", "#yapayzeka", "#kariyer", "#rotametakariyer"],
    format: "carousel",
    slideCount: 4,
    status: "onay-bekliyor",
    source: "ai-haber",
    newsId: "h3",
    author: "AI Asistan",
    createdAt: "2026-12-04T09:10:00+03:00",
    publishAt: "2026-12-06T12:00:00+03:00",
  },
  {
    id: "p2",
    title: "Açık kaynak modeller neden önemli?",
    caption:
      "Açık kaynak dil modelleri kurumsal dünyada hızla yayılıyor. Peki bu gelişme, yazılım alanında kariyer planlayan öğrenciler için ne anlama geliyor?",
    hashtags: ["#açıkkaynak", "#yapayzeka", "#teknoloji"],
    format: "tekli",
    slideCount: 1,
    status: "onay-bekliyor",
    source: "ai-haber",
    newsId: "h1",
    author: "AI Asistan",
    createdAt: "2026-12-04T08:50:00+03:00",
    publishAt: "2026-12-07T18:00:00+03:00",
  },
  {
    id: "p3",
    title: "Kariyer Günleri 2026 duyurusu",
    caption:
      "Kariyer Günleri 2026 için geri sayım başladı! 12 Aralık'ta Kutlubey Kampüsü'nde sektör profesyonelleriyle buluşuyoruz.\n\nKayıt bağlantısı profilimizde.",
    hashtags: ["#kariyergünleri", "#bartınüniversitesi", "#rotametakariyer"],
    format: "carousel",
    slideCount: 5,
    status: "onay-bekliyor",
    source: "manuel",
    author: "Elif Yılmaz",
    createdAt: "2026-12-03T16:20:00+03:00",
    publishAt: "2026-12-05T10:00:00+03:00",
  },
  {
    id: "p4",
    title: "CV atölyesi kayıtları başladı",
    caption:
      "CV ve LinkedIn Atölyesi'nde profilini birlikte güçlendiriyoruz. Kontenjan 60 kişiyle sınırlı, yerini şimdiden ayırt.",
    hashtags: ["#cv", "#linkedin", "#atölye"],
    format: "tekli",
    slideCount: 1,
    status: "onay-bekliyor",
    source: "manuel",
    author: "Mert Demir",
    createdAt: "2026-12-03T11:05:00+03:00",
    publishAt: "2026-12-08T12:30:00+03:00",
  },
  {
    id: "p5",
    title: "Toplantı asistanlarına Türkçe desteği",
    caption:
      "Toplantı notlarını otomatik özetleyen AI asistanları artık Türkçe konuşmaları da anlayabiliyor. Grup projelerinde zaman kazandıracak bir gelişme.",
    hashtags: ["#aiaraçları", "#verimlilik", "#teknoloji"],
    format: "tekli",
    slideCount: 1,
    status: "onay-bekliyor",
    source: "ai-haber",
    newsId: "h7",
    author: "AI Asistan",
    createdAt: "2026-12-02T13:00:00+03:00",
    publishAt: "2026-12-09T19:00:00+03:00",
  },
  {
    id: "p6",
    title: "Konuşmacı tanıtımı: Selin Kaya",
    caption:
      "Kariyer Günleri konuşmacımız Selin Kaya, ürün yönetiminde 10 yıllık deneyimini bizimle paylaşacak.",
    hashtags: ["#konuşmacı", "#kariyergünleri"],
    format: "tekli",
    slideCount: 1,
    status: "planlandi",
    source: "manuel",
    author: "Elif Yılmaz",
    createdAt: "2026-12-02T10:00:00+03:00",
    publishAt: "2026-12-06T19:30:00+03:00",
  },
  {
    id: "p7",
    title: "Dizüstülerde yerel AI dönemi",
    caption:
      "Yeni nesil dizüstü bilgisayarlar yapay zekâ görevlerini internet olmadan çalıştırabiliyor. Bu değişimin öğrencilere etkisini derledik.",
    hashtags: ["#teknoloji", "#yapayzeka"],
    format: "carousel",
    slideCount: 3,
    status: "planlandi",
    source: "ai-haber",
    newsId: "h2",
    author: "AI Asistan",
    createdAt: "2026-12-02T09:30:00+03:00",
    publishAt: "2026-12-10T12:00:00+03:00",
  },
  {
    id: "p8",
    title: "Mülakat simülasyonu hatırlatması",
    caption: "Mülakat Simülasyonu'na son 3 kontenjan! Gerçek mülakat deneyimi için hemen kaydol.",
    hashtags: ["#mülakat", "#kariyer"],
    format: "tekli",
    slideCount: 1,
    status: "planlandi",
    source: "manuel",
    author: "Mert Demir",
    createdAt: "2026-12-01T15:40:00+03:00",
    publishAt: "2026-12-11T09:00:00+03:00",
  },
  {
    id: "p9",
    title: "Kariyer Günleri geri sayım",
    caption: "Yarın Kariyer Günleri'nde görüşmek üzere! Program akışını kaydırarak inceleyebilirsin.",
    hashtags: ["#kariyergünleri", "#rotametakariyer"],
    format: "carousel",
    slideCount: 3,
    status: "planlandi",
    source: "manuel",
    author: "Zeynep Arslan",
    createdAt: "2026-12-01T12:00:00+03:00",
    publishAt: "2026-12-11T18:00:00+03:00",
  },
  {
    id: "p10",
    title: "Haftanın kariyer ipucu",
    caption: "Haftanın ipucu: Her başvuruda CV'ni ilana göre uyarlamak geri dönüş oranını belirgin şekilde artırır.",
    hashtags: ["#kariyeripucu", "#cv"],
    format: "tekli",
    slideCount: 1,
    status: "yayinlandi",
    source: "manuel",
    author: "Zeynep Arslan",
    createdAt: "2026-12-02T17:00:00+03:00",
    publishAt: "2026-12-03T18:30:00+03:00",
  },
  {
    id: "p11",
    title: "Kampüste akıllı enerji",
    caption: "Kampüslerde enerji tüketimini veriyle yöneten akıllı sistemler yaygınlaşıyor.",
    hashtags: ["#teknoloji", "#sürdürülebilirlik"],
    format: "tekli",
    slideCount: 1,
    status: "yayinlandi",
    source: "ai-haber",
    newsId: "h9",
    author: "AI Asistan",
    createdAt: "2026-12-01T13:00:00+03:00",
    publishAt: "2026-12-02T12:00:00+03:00",
  },
  {
    id: "p12",
    title: "LinkedIn profil ipuçları #3",
    caption: "LinkedIn profilini öne çıkaracak 6 küçük dokunuş. Kaydet, sonra uygula!",
    hashtags: ["#linkedin", "#kariyer"],
    format: "carousel",
    slideCount: 6,
    status: "yayinlandi",
    source: "manuel",
    author: "Elif Yılmaz",
    createdAt: "2026-11-30T11:00:00+03:00",
    publishAt: "2026-12-01T19:00:00+03:00",
  },
  {
    id: "p13",
    title: "Etkinlik özeti: Mülakat simülasyonu",
    caption: "Geçen haftaki mülakat simülasyonundan kareler. Katılan herkese teşekkürler!",
    hashtags: ["#etkinlik", "#rotametakariyer"],
    format: "carousel",
    slideCount: 8,
    status: "yayinlandi",
    source: "manuel",
    author: "Mert Demir",
    createdAt: "2026-11-27T10:00:00+03:00",
    publishAt: "2026-11-28T20:00:00+03:00",
  },
  {
    id: "p14",
    title: "Sponsor teşekkür gönderisi",
    caption: "Kariyer Günleri'ne destek veren sponsorlarımıza teşekkür ederiz.",
    hashtags: ["#sponsor", "#teşekkürler"],
    format: "carousel",
    slideCount: 2,
    status: "taslak",
    source: "manuel",
    author: "Zeynep Arslan",
    createdAt: "2026-12-04T10:30:00+03:00",
    publishAt: "2026-12-15T12:00:00+03:00",
  },
  {
    id: "p15",
    title: "Veri merkezi yatırımları",
    caption: "Bulut sağlayıcıları yenilenebilir enerjiyle çalışan veri merkezlerine yatırım yapıyor.",
    hashtags: ["#bulut", "#teknoloji"],
    format: "tekli",
    slideCount: 1,
    status: "reddedildi",
    source: "ai-haber",
    newsId: "h10",
    author: "AI Asistan",
    createdAt: "2026-12-01T16:00:00+03:00",
    publishAt: "2026-12-04T12:00:00+03:00",
  },
];

export function postsByStatus(status: PostStatus) {
  return posts.filter((post) => post.status === status);
}
