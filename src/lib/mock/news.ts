// Temsili haber verileri. Haber kaynağı entegrasyonu yapıldığında gerçek verilerle değiştirilecek.

export type NewsCategory = "yapay-zeka" | "yazilim" | "teknoloji" | "ai-araclari" | "sirketler";

export const newsCategoryLabels: Record<NewsCategory, string> = {
  "yapay-zeka": "Yapay Zekâ",
  yazilim: "Yazılım",
  teknoloji: "Teknoloji",
  "ai-araclari": "Yeni AI Araçları",
  sirketler: "Şirket Gelişmeleri",
};

export type NewsItem = {
  id: string;
  title: string;
  summary: string;
  category: NewsCategory;
  source: string;
  sourceUrl: string;
  publishedAt: string;
};

export const news: NewsItem[] = [
  {
    id: "h1",
    title: "Açık kaynak dil modelleri kurumsal kullanımda hız kazanıyor",
    summary:
      "Şirketlerin maliyet ve veri gizliliği nedeniyle kendi altyapılarında çalıştırabildikleri açık kaynak modellere yöneldiği görülüyor.",
    category: "yapay-zeka",
    source: "MIT Technology Review",
    sourceUrl: "https://www.technologyreview.com",
    publishedAt: "2026-12-04T08:30:00+03:00",
  },
  {
    id: "h2",
    title: "Yeni nesil dizüstü bilgisayarlarda yerel AI işlemcileri öne çıkıyor",
    summary:
      "Üreticiler, internet bağlantısı gerektirmeden yapay zekâ görevlerini çalıştırabilen NPU birimlerini standart donanım olarak sunuyor.",
    category: "teknoloji",
    source: "The Verge",
    sourceUrl: "https://www.theverge.com",
    publishedAt: "2026-12-04T09:15:00+03:00",
  },
  {
    id: "h3",
    title: "Teknoloji şirketleri yeni mezunlar için AI odaklı staj programları açıyor",
    summary:
      "Büyük teknoloji şirketleri, yaz dönemi için yapay zekâ ve veri bilimi odaklı staj kontenjanlarını artırıyor.",
    category: "sirketler",
    source: "TechCrunch",
    sourceUrl: "https://techcrunch.com",
    publishedAt: "2026-12-04T07:45:00+03:00",
  },
  {
    id: "h4",
    title: "Sunum hazırlamayı hızlandıran yeni AI aracı öğrencilerin gündeminde",
    summary:
      "Metin taslağından otomatik slayt düzeni oluşturan araç, ücretsiz öğrenci planıyla dikkat çekiyor.",
    category: "ai-araclari",
    source: "Product Hunt",
    sourceUrl: "https://www.producthunt.com",
    publishedAt: "2026-12-03T19:00:00+03:00",
  },
  {
    id: "h5",
    title: "Üniversitelerde yapay zekâ okuryazarlığı dersleri yaygınlaşıyor",
    summary:
      "Pek çok üniversite, farklı bölümlerden öğrencilere yönelik temel yapay zekâ ve etik derslerini müfredata ekliyor.",
    category: "yapay-zeka",
    source: "Webrazzi",
    sourceUrl: "https://webrazzi.com",
    publishedAt: "2026-12-03T14:10:00+03:00",
  },
  {
    id: "h6",
    title: "TypeScript projelerinde tip güvenliğini artıran yeni derleyici seçenekleri",
    summary:
      "Yeni katı denetim seçenekleri, büyük kod tabanlarında hataların daha erken yakalanmasını hedefliyor.",
    category: "yazilim",
    source: "GitHub Blog",
    sourceUrl: "https://github.blog",
    publishedAt: "2026-12-03T10:00:00+03:00",
  },
  {
    id: "h7",
    title: "Toplantı notlarını özetleyen asistanlara Türkçe desteği geliyor",
    summary:
      "Toplantı asistanları, Türkçe konuşmaları yazıya döküp eylem maddelerini çıkarabilen özellikler duyuruyor.",
    category: "ai-araclari",
    source: "Webrazzi",
    sourceUrl: "https://webrazzi.com",
    publishedAt: "2026-12-02T12:30:00+03:00",
  },
  {
    id: "h8",
    title: "Yapay zekâ destekli kod incelemesi ekiplerde standart hale geliyor",
    summary:
      "Yazılım ekiplerinin önemli bir bölümü, kod incelemelerinde AI asistanlarını ilk kontrol adımı olarak kullanıyor.",
    category: "yazilim",
    source: "Stack Overflow Blog",
    sourceUrl: "https://stackoverflow.blog",
    publishedAt: "2026-12-02T16:45:00+03:00",
  },
  {
    id: "h9",
    title: "Kampüslerde akıllı enerji yönetimi uygulamaları artıyor",
    summary:
      "Sensör ve veri analitiği temelli sistemler, üniversite kampüslerinde enerji tüketimini optimize etmek için kullanılıyor.",
    category: "teknoloji",
    source: "ShiftDelete.Net",
    sourceUrl: "https://shiftdelete.net",
    publishedAt: "2026-12-01T11:20:00+03:00",
  },
  {
    id: "h10",
    title: "Bulut sağlayıcıları sürdürülebilir veri merkezi yatırımlarını artırıyor",
    summary:
      "Şirketler, artan yapay zekâ iş yüklerinin enerji ihtiyacını yenilenebilir kaynaklarla karşılamayı hedefliyor.",
    category: "sirketler",
    source: "Wired",
    sourceUrl: "https://www.wired.com",
    publishedAt: "2026-12-01T15:00:00+03:00",
  },
  {
    id: "h11",
    title: "Çok modlu modeller eğitimde kişiselleştirilmiş öğrenmeyi destekliyor",
    summary:
      "Metin, görsel ve sesi birlikte işleyebilen modeller, öğrencinin seviyesine göre uyarlanan içerikler üretmek için deneniyor.",
    category: "yapay-zeka",
    source: "MIT Technology Review",
    sourceUrl: "https://www.technologyreview.com",
    publishedAt: "2026-11-30T10:00:00+03:00",
  },
  {
    id: "h12",
    title: "Web geliştirmede sunucu bileşenleri yaklaşımı olgunlaşıyor",
    summary:
      "Modern çatılar, sunucuda çalışan bileşenlerle tarayıcıya daha az JavaScript gönderen uygulamalar geliştirmeyi kolaylaştırıyor.",
    category: "yazilim",
    source: "Smashing Magazine",
    sourceUrl: "https://www.smashingmagazine.com",
    publishedAt: "2026-11-29T13:00:00+03:00",
  },
];

export function getNewsById(id: string) {
  return news.find((item) => item.id === id);
}

export function sortNewsByDate(items: NewsItem[]) {
  return [...items].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}
