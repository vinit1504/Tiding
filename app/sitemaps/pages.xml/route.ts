import { NextResponse } from "next/server";
import { canonicalUrl } from "@/lib/seo/metadata";
import { renderUrlSetXml, type SitemapUrlEntry } from "@/lib/seo/sitemap-xml";

export const revalidate = 3600;

export async function GET() {
  const entries: SitemapUrlEntry[] = [
    { url: canonicalUrl("/"), changeFrequency: "daily", priority: 1.0 },
    { url: canonicalUrl("/categories"), changeFrequency: "daily", priority: 0.9 },
    { url: canonicalUrl("/delivery-areas"), changeFrequency: "weekly", priority: 0.8 },
    { url: canonicalUrl("/offers"), changeFrequency: "daily", priority: 0.7 },
    { url: canonicalUrl("/faq"), changeFrequency: "monthly", priority: 0.6 },
    { url: canonicalUrl("/about"), changeFrequency: "monthly", priority: 0.5 },
    { url: canonicalUrl("/contact"), changeFrequency: "monthly", priority: 0.5 },
    { url: canonicalUrl("/privacy-policy"), changeFrequency: "yearly", priority: 0.3 },
    { url: canonicalUrl("/terms"), changeFrequency: "yearly", priority: 0.3 },
  ];

  const xml = renderUrlSetXml(entries);

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
