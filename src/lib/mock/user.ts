// Temsili veriler. Kimlik doğrulama eklendiğinde oturumdaki kullanıcıyla değiştirilecek.

export const INSTAGRAM_HANDLE = "rotametakariyer";

export const currentUser = {
  name: "Elif Yılmaz",
  firstName: "Elif",
  role: "Kulüp Yöneticisi",
  initials: "EY",
};

export type Notification = {
  id: string;
  title: string;
  time: string;
  unread: boolean;
};

export const notifications: Notification[] = [
  { id: "n1", title: "5 içerik onayınızı bekliyor", time: "5 dk önce", unread: true },
  { id: "n2", title: "12 yeni teknoloji haberi toplandı", time: "1 saat önce", unread: true },
  { id: "n3", title: "“Haftanın kariyer ipucu” yayınlandı", time: "Dün", unread: false },
];
