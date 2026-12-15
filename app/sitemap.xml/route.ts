import { NextResponse } from "next/server";
import { catalogService } from "@/lib/api/catalog-service";
import { canonicalUrl } from "@/lib/seo/metadata";
import { renderSitemapIndexXml } from "@/lib/seo/sitemap-xml";

export const dynamic = "force-dynamic";

const PRODUCTS_PER_SITEMAP = 5000;
const API_PAGE_SIZE = 100;

export async function GET() {
  let productSitemapCount = 1;

  try {
    const firstPage = await catalogService.getProductsPaginated({
      page: 1,
      limit: API_PAGE_SIZE,
      next: { revalidate: 300 },
    });

    const totalItems = firstPage.meta?.pagination?.totalItems;
    const totalPages = firstPage.meta?.pagination?.totalPages;

    if (typeof totalItems === "number" && totalItems > 0) {
      productSitemapCount = Math.max(
        1,
        Math.ceil(totalItems / PRODUCTS_PER_SITEMAP)
      );
    } else if (typeof totalPages === "number" && totalPages > 0) {
      const pagesPerChunk = Math.max(1, Math.floor(PRODUCTS_PER_SITEMAP / API_PAGE_SIZE));
      productSitemapCount = Math.max(1, Math.ceil(totalPages / pagesPerChunk));
    }
  } catch {
    productSitemapCount = 1;
  }

  const entries = [
    { url: canonicalUrl("/sitemaps/pages.xml") },
    { url: canonicalUrl("/sitemaps/categories.xml") },
    ...Array.from({ length: productSitemapCount }, (_, index) => ({
      url: canonicalUrl(`/product/sitemap/${index}.xml`),
    })),
  ];

  const xml = renderSitemapIndexXml(entries);

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
    },
  });
}
