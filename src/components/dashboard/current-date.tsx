"use client";

const formatter = new Intl.DateTimeFormat("tr-TR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Istanbul",
});

export function CurrentDate({ className }: { className?: string }) {
  // cacheComponents açıkken saat okuması Suspense sınırı içinde kalmalıdır
  const today = formatter.format(new Date());

  return (
    <time className={className} suppressHydrationWarning>
      {today}
    </time>
  );
}
