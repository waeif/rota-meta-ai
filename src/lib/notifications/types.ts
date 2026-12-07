import type { IconName } from "@/components/ui/icon";

export const notificationKinds = [
  "post.pending",
  "post.approved",
  "post.rejected",
  "post.published",
  "news.recommended",
  "user.role_changed",
] as const;
export type NotificationKind = (typeof notificationKinds)[number];

export const notificationIcons: Record<NotificationKind, IconName> = {
  "post.pending": "shield-check",
  "post.approved": "check",
  "post.rejected": "x",
  "post.published": "send",
  "news.recommended": "sparkles",
  "user.role_changed": "users",
};

export function isNotificationKind(value: unknown): value is NotificationKind {
  return (
    typeof value === "string" &&
    (notificationKinds as readonly string[]).includes(value)
  );
}

export type NotificationItem = {
  id: number;
  kind: NotificationKind;
  title: string;
  body: string;
  link: string | null;
  actorName: string | null;
  createdAt: string;
  read: boolean;
};

export type NotificationFeed = {
  items: NotificationItem[];
  unread: number;
  /** Tablo henüz kurulmamışsa `false`. */
  ready: boolean;
};

export const NOTIFICATION_LIST_LIMIT = 20;
