const TIME_ZONE = "Europe/Istanbul";

const formatters = {
  date: new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", year: "numeric", timeZone: TIME_ZONE }),
  dateTime: new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TIME_ZONE,
  }),
  time: new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE }),
  day: new Intl.DateTimeFormat("tr-TR", { day: "numeric", timeZone: TIME_ZONE }),
  monthShort: new Intl.DateTimeFormat("tr-TR", { month: "short", timeZone: TIME_ZONE }),
  weekdayLong: new Intl.DateTimeFormat("tr-TR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: TIME_ZONE,
  }),
};

export type DateFormat = keyof typeof formatters;

export function formatDate(iso: string, format: DateFormat = "date") {
  return formatters[format].format(new Date(iso));
}

const dayKeyFormatter = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: TIME_ZONE,
});

/** Tarihi İstanbul saatine göre `YYYY-MM-DD` anahtarına çevirir. */
export function dayKey(iso: string) {
  return dayKeyFormatter.format(new Date(iso));
}
