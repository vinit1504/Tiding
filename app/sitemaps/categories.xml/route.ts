import { NextResponse } from "next/server";
import { catalogService } from "@/lib/api/catalog-service";
import { canonicalUrl, isPublishableCategory } from "@/lib/seo/metadata";
import { renderUrlSetXml, toIsoDate, type SitemapUrlEntry } from "@/lib/seo/sitemap-xml";

export const dynamic = "force-dynamic";

export async function GET() {
  const categories = await catalogService.getAllActiveCategories({
    revalidate: 300,
  });

  const seen = new Set<string>();
  const entries: SitemapUrlEntry[] = [];

  for (const category of categories) {
    if (!isPublishableCategory(category)) continue;
    const url = canonicalUrl(`/category/${category.slug}`);
    if (seen.has(url)) continue;
    seen.add(url);

    const image = category.image_url || category.icon_url;
    entries.push({
      url,
      lastModified: toIsoDate(category.updated_at || category.created_at),
      changeFrequency: "daily",
      priority: 0.9,
      ...(image && (image.startsWith("http://") || image.startsWith("https://"))
        ? { images: [image] }
        : {}),
    });
  }

  const xml = renderUrlSetXml(entries);

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
    },
  });
}
