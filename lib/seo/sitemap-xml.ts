export interface SitemapUrlEntry {
  url: string;
  lastModified?: string | Date;
  changeFrequency?:
    | "always"
    | "hourly"
    | "daily"
    | "weekly"
    | "monthly"
    | "yearly"
    | "never";
  priority?: number;
  images?: string[];
}

export interface SitemapIndexEntry {
  url: string;
  lastModified?: string | Date;
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function toIsoDate(value?: string | Date | null): string | undefined {
  if (!value) return undefined;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString();
}

export function renderUrlSetXml(entries: SitemapUrlEntry[]): string {
  const hasImages = entries.some((entry) => entry.images && entry.images.length > 0);
  const namespaces = hasImages
    ? 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"'
    : 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';

  const urlsXml = entries
    .map((entry) => {
      const lastmod = toIsoDate(entry.lastModified);
      const imagesXml = (entry.images ?? [])
        .filter((img) => img.startsWith("http://") || img.startsWith("https://"))
        .map((img) => `<image:image><image:loc>${escapeXml(img)}</image:loc></image:image>`)
        .join("");

      return [
        "  <url>",
        `    <loc>${escapeXml(entry.url)}</loc>`,
        ...(lastmod ? [`    <lastmod>${escapeXml(lastmod)}</lastmod>`] : []),
        ...(entry.changeFrequency
          ? [`    <changefreq>${escapeXml(entry.changeFrequency)}</changefreq>`]
          : []),
        ...(typeof entry.priority === "number"
          ? [`    <priority>${entry.priority.toFixed(1)}</priority>`]
          : []),
        ...(imagesXml ? [`    ${imagesXml}`] : []),
        "  </url>",
      ].join("\n");
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<urlset ${namespaces}>`,
    urlsXml,
    "</urlset>",
  ].join("\n");
}

export function renderSitemapIndexXml(entries: SitemapIndexEntry[]): string {
  const sitemapsXml = entries
    .map((entry) => {
      const lastmod = toIsoDate(entry.lastModified);
      return [
        "  <sitemap>",
        `    <loc>${escapeXml(entry.url)}</loc>`,
        ...(lastmod ? [`    <lastmod>${escapeXml(lastmod)}</lastmod>`] : []),
        "  </sitemap>",
      ].join("\n");
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    sitemapsXml,
    "</sitemapindex>",
  ].join("\n");
}
