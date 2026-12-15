import type { MetadataRoute } from "next";
import { catalogService } from "@/lib/api/catalog-service";
import { canonicalUrl, isPublishableProduct } from "@/lib/seo/metadata";
import { toIsoDate } from "@/lib/seo/sitemap-xml";

export const revalidate = 300;
export const dynamicParams = true;

const API_PAGE_SIZE = 100;
const PAGES_PER_SITEMAP = 50; // 5,000 products per sitemap chunk

export async function generateSitemaps() {
  let totalChunks = 1;

  try {
    const firstPage = await catalogService.getProductsPaginated({
      page: 1,
      limit: API_PAGE_SIZE,
      next: { revalidate: 300 },
    });

    const totalItems = firstPage.meta?.pagination?.totalItems;
    const totalPages = firstPage.meta?.pagination?.totalPages;

    if (typeof totalItems === "number" && totalItems > 0) {
      totalChunks = Math.max(
        1,
        Math.ceil(totalItems / (API_PAGE_SIZE * PAGES_PER_SITEMAP))
      );
    } else if (typeof totalPages === "number" && totalPages > 0) {
      totalChunks = Math.max(1, Math.ceil(totalPages / PAGES_PER_SITEMAP));
    }
  } catch {
    totalChunks = 1;
  }

  return Array.from({ length: totalChunks }, (_, id) => ({ id }));
}

export default async function sitemap(props: {
  id: Promise<string>;
}): Promise<MetadataRoute.Sitemap> {
  const resolvedId = await props.id;
  const chunkIndex = Math.max(0, Number.parseInt(String(resolvedId), 10) || 0);
  const startPage = chunkIndex * PAGES_PER_SITEMAP + 1;
  const endPage = startPage + PAGES_PER_SITEMAP - 1;

  const seen = new Set<string>();
  const entries: MetadataRoute.Sitemap = [];

  for (let page = startPage; page <= endPage; page++) {
    const { data, meta } = await catalogService.getProductsPaginated({
      page,
      limit: API_PAGE_SIZE,
      next: { revalidate: 300 },
    });

    if (!data.length) break;

    let addedOnPage = 0;
    for (const product of data) {
      if (!isPublishableProduct(product)) continue;
      const url = canonicalUrl(`/product/${product.slug}`);
      if (seen.has(url)) continue;
      seen.add(url);
      addedOnPage++;

      const lastModified = toIsoDate(product.updated_at || product.created_at);
      const imageUrl =
        product.image_url &&
        (product.image_url.startsWith("http://") ||
          product.image_url.startsWith("https://"))
          ? product.image_url
          : undefined;

      entries.push({
        url,
        ...(lastModified ? { lastModified } : {}),
        changeFrequency: "daily",
        priority: 0.8,
        ...(imageUrl ? { images: [imageUrl] } : {}),
      });
    }

    if (!meta?.pagination?.hasNextPage || addedOnPage === 0) break;
  }

  return entries;
}
