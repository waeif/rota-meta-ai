import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const USER_AGENT = "RotaMetaAI/1.0 (haber okuyucu)";
const TIMEOUT_MS = 10_000;
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const SUMMARY_LENGTH = 500;
/** Beslemedeki tam metin için üst sınır (veritabanındaki sınırla aynı). */
export const CONTENT_LENGTH = 6000;
/** Bundan kısa "tam metin" özetten farksız sayılır ve saklanmaz. */
const MIN_CONTENT_GAIN = 200;
const COMMON_FEED_PATHS = ["/feed", "/feed/", "/rss", "/rss.xml", "/atom.xml"];

export type FeedItem = {
  title: string;
  link: string;
  publishedAt: string | null;
  summary: string;
  /** Yayıncı beslemede tam metni veriyorsa paragrafları korunmuş düz metin; yoksa boş. */
  content: string;
};

export type ResolvedFeed = {
  feedUrl: string;
  items: FeedItem[];
};

/** Kullanıcıya gösterilebilecek, Türkçe mesajlı hata. */
export class FeedError extends Error {}

export function feedErrorMessage(error: unknown) {
  if (error instanceof FeedError) return error.message;
  if (error instanceof DOMException && error.name === "TimeoutError") {
    return "Site zamanında yanıt vermedi. Daha sonra tekrar dene.";
  }
  return "Siteye ulaşılamadı. Adresi kontrol edip tekrar dene.";
}

export function normalizeUrl(input: string) {
  const trimmed = input.trim();
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    throw new FeedError("Geçerli bir web adresi gir. Örn. https://webrazzi.com");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new FeedError("Yalnızca http ve https adresleri kullanılabilir.");
  }
  if (url.username || url.password) throw new FeedError("Adres kullanıcı adı veya şifre içeremez.");
  if (url.port && url.port !== "80" && url.port !== "443") {
    throw new FeedError("Standart dışı port içeren adresler kullanılamaz.");
  }
  url.hash = "";
  return url;
}

function isPrivateIPv4(ip: string) {
  const [a, b, c] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) ||
    (a === 198 && (b === 18 || b === 19))
  );
}

function isPrivateAddress(ip: string) {
  if (isIP(ip) === 4) return isPrivateIPv4(ip);
  const lower = ip.toLowerCase();
  const mappedDotted = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mappedDotted) return isPrivateIPv4(mappedDotted[1]);
  const mappedHex = lower.match(/^::ffff:([\da-f]{1,4}):([\da-f]{1,4})$/);
  if (mappedHex) {
    const high = parseInt(mappedHex[1], 16);
    const low = parseInt(mappedHex[2], 16);
    return isPrivateIPv4(`${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`);
  }
  // "::" ile başlayan adresler (yerel, eşlenmiş, eski IPv4 uyumlu) ve NAT64 hiçbir zaman genel bir site değildir.
  return (
    lower.startsWith("::") ||
    lower.startsWith("64:ff9b:") ||
    lower.startsWith("fc") ||
    lower.startsWith("fd") ||
    /^fe[89ab]/.test(lower) ||
    lower.startsWith("ff")
  );
}

/** Sunucunun iç ağdaki adreslere istek atmasını engeller. */
async function assertPublicHost(url: URL) {
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  if (hostname === "localhost" || hostname.endsWith(".localhost") || hostname.endsWith(".local")) {
    throw new FeedError("Yerel ağ adresleri kullanılamaz.");
  }

  const addresses = isIP(hostname)
    ? [hostname]
    : await lookup(hostname, { all: true, verbatim: true })
        .then((results) => results.map((result) => result.address))
        .catch(() => {
          throw new FeedError("Bu alan adı bulunamadı. Adresi kontrol et.");
        });

  if (addresses.length === 0 || addresses.some(isPrivateAddress)) {
    throw new FeedError("Yerel ağ adresleri kullanılamaz.");
  }
}

function charsetOf(contentType: string, head: Uint8Array) {
  const fromHeader = contentType.match(/charset=["']?([\w-]+)/i)?.[1];
  if (fromHeader) return fromHeader;
  const declaration = new TextDecoder("ascii").decode(head.slice(0, 200));
  return declaration.match(/encoding=["']([\w-]+)["']/i)?.[1] ?? "utf-8";
}

async function readLimited(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array();

  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      throw new FeedError("Sitenin yanıtı çok büyük.");
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

async function fetchText(start: URL) {
  let url = start;
  for (let redirects = 0; ; redirects++) {
    await assertPublicHost(url);
    const response = await fetch(url, {
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        "user-agent": USER_AGENT,
        accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.8",
      },
    });

    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      if (redirects >= MAX_REDIRECTS) throw new FeedError("Site çok fazla yönlendirme yaptı.");
      url = normalizeUrl(new URL(location, url).href);
      continue;
    }
    if (!response.ok) throw new FeedError(`Site isteği kabul etmedi (HTTP ${response.status}).`);

    const bytes = await readLimited(response);
    const charset = charsetOf(response.headers.get("content-type") ?? "", bytes);
    let decoder: TextDecoder;
    try {
      decoder = new TextDecoder(charset);
    } catch {
      decoder = new TextDecoder("utf-8");
    }
    return { url, text: decoder.decode(bytes) };
  }
}

const namedEntities: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  hellip: "…",
  ndash: "–",
  mdash: "—",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
};

function decodeEntities(text: string) {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === "#") {
      const code = entity[1].toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return namedEntities[entity.toLowerCase()] ?? match;
  });
}

function toPlainText(raw: string) {
  const unwrapped = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  const html = /&lt;\/?[a-z]/i.test(unwrapped) ? decodeEntities(unwrapped) : unwrapped;
  const withoutTags = html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ");
  return decodeEntities(withoutTags).replace(/\s+/g, " ").trim();
}

/** HTML'i paragrafları koruyarak düz metne çevirir (yapay zekâ girdisi için). */
function toParagraphText(raw: string) {
  const unwrapped = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  const html = /&lt;\/?[a-z]/i.test(unwrapped) ? decodeEntities(unwrapped) : unwrapped;
  const text = html
    .replace(/<(script|style|figure|figcaption|iframe|noscript)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|blockquote|tr)>/gi, "\n\n")
    .replace(/<[^>]+>/g, " ");
  return (
    decodeEntities(text)
      .split(/\n{2,}/)
      .map((paragraph) => paragraph.replace(/\s+/g, " ").trim())
      // WordPress'in "Yazı ilk olarak … sitesinde yayınlandı" gibi besleme notlarını at.
      .filter(
        (paragraph) =>
          paragraph &&
          !(paragraph.length < 200 && /(appeared first on|ilk olarak .* (sitesinde|yayınlandı))/i.test(paragraph)),
      )
      .join("\n\n")
  );
}

function fullContent(block: string, summary: string) {
  for (const name of ["content:encoded", "content"]) {
    const match = block.match(new RegExp(`<${escapeTag(name)}(?:\\s[^>]*)?>([\\s\\S]*?)</${escapeTag(name)}>`, "i"));
    if (!match) continue;
    const text = toParagraphText(match[1]);
    if (text.length < summary.length + MIN_CONTENT_GAIN) continue;
    if (text.length <= CONTENT_LENGTH) return text;
    const cut = text.slice(0, CONTENT_LENGTH);
    const end = Math.max(cut.lastIndexOf("\n\n"), cut.lastIndexOf(". "));
    return (end > CONTENT_LENGTH * 0.6 ? cut.slice(0, end + 1) : cut).trim();
  }
  return "";
}

function escapeTag(name: string) {
  return name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function tagContent(block: string, ...names: string[]) {
  for (const name of names) {
    const match = block.match(new RegExp(`<${escapeTag(name)}(?:\\s[^>]*)?>([\\s\\S]*?)</${escapeTag(name)}>`, "i"));
    if (match) {
      const text = toPlainText(match[1]);
      if (text) return text;
    }
  }
  return "";
}

function attribute(tag: string, name: string) {
  const match = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i"));
  return match ? decodeEntities(match[2] ?? match[3] ?? "") : null;
}

function itemLink(block: string, base: URL) {
  const candidates: string[] = [];
  const rssLink = tagContent(block, "link");
  if (rssLink) candidates.push(rssLink);

  for (const tag of block.match(/<link\b[^>]*>/gi) ?? []) {
    const rel = attribute(tag, "rel");
    const href = attribute(tag, "href");
    if (href && (!rel || rel === "alternate")) candidates.push(href);
  }
  const guid = block.match(/<guid\b([^>]*)>([\s\S]*?)<\/guid>/i);
  if (guid && attribute(guid[0], "isPermaLink") !== "false") candidates.push(toPlainText(guid[2]));

  for (const candidate of candidates) {
    try {
      const url = new URL(candidate, base);
      if (url.protocol === "https:" || url.protocol === "http:") return url.href;
    } catch {
      // Geçersiz bağlantı; sıradaki adaya geç.
    }
  }
  return null;
}

function parseDate(value: string) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function parseFeed(xml: string, base: URL): FeedItem[] {
  const blocks = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? xml.match(/<entry\b[\s\S]*?<\/entry>/gi) ?? [];
  const items: FeedItem[] = [];

  for (const block of blocks) {
    const title = tagContent(block, "title");
    const link = itemLink(block, base);
    if (!title || !link) continue;

    const summary = tagContent(block, "description", "summary", "content:encoded", "content");
    items.push({
      title: title.slice(0, 300),
      link,
      publishedAt: parseDate(tagContent(block, "pubDate", "published", "updated", "dc:date")),
      summary: summary.length > SUMMARY_LENGTH ? `${summary.slice(0, SUMMARY_LENGTH - 1).trimEnd()}…` : summary,
      content: fullContent(block, summary.slice(0, SUMMARY_LENGTH)),
    });
  }
  return items;
}

function looksLikeFeed(text: string) {
  return /<(rss|feed|rdf:RDF)\b/i.test(text.slice(0, 5000));
}

function discoverFeedUrls(html: string, base: URL) {
  const urls: string[] = [];
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    const type = attribute(tag, "type")?.toLowerCase();
    const href = attribute(tag, "href");
    if (!href || (type !== "application/rss+xml" && type !== "application/atom+xml")) continue;
    try {
      urls.push(new URL(href, base).href);
    } catch {
      // Geçersiz bağlantı; atla.
    }
  }
  return urls;
}

function toResolvedFeed(url: URL, text: string): ResolvedFeed {
  const items = parseFeed(text, url);
  if (items.length === 0) throw new FeedError("RSS okundu ama içinde haber bulunamadı.");
  return { feedUrl: url.href, items };
}

/**
 * Verilen adres bir RSS/Atom akışıysa onu okur; bir web sitesiyse sayfadaki
 * RSS bağlantısını ve yaygın RSS yollarını dener.
 */
export async function resolveFeed(input: string): Promise<ResolvedFeed> {
  const url = normalizeUrl(input);
  const page = await fetchText(url);
  if (looksLikeFeed(page.text)) return toResolvedFeed(page.url, page.text);

  const candidates = [
    ...discoverFeedUrls(page.text, page.url),
    ...COMMON_FEED_PATHS.map((path) => new URL(path, page.url.origin).href),
  ];
  for (const candidate of [...new Set(candidates)].slice(0, 6)) {
    try {
      const feed = await fetchText(normalizeUrl(candidate));
      if (looksLikeFeed(feed.text)) return toResolvedFeed(feed.url, feed.text);
    } catch {
      // Bu aday çalışmadı; sıradakini dene.
    }
  }
  throw new FeedError("Bu adreste RSS bulunamadı. Sitenin RSS adresini elle girmeyi dene.");
}
