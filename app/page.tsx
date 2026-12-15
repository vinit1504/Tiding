import React from "react";
import type { Metadata } from "next";
import { catalogService } from "@/lib/api/catalog-service";
import { storeService } from "@/lib/api/store-service";
import { bannerService } from "@/lib/api/banner-service";
import { SITE_CONFIG } from "@/lib/constants/site-config";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { WebsiteJsonLd } from "@/components/seo/website-json-ld";
import { HomeView } from "@/components/home/home-view";

export const revalidate = 120;

export const metadata: Metadata = buildPageMetadata({
  title: `${SITE_CONFIG.name} - ${SITE_CONFIG.tagline}`,
  description: SITE_CONFIG.description,
  path: "/",
  keywords: SITE_CONFIG.keywords,
  useAbsoluteTitle: true,
});

export default async function HomePage() {
  const nextConfig = { revalidate: 120 };

  const [initialCategories, initialContext, initialBanners] = await Promise.all([
    catalogService.getAllActiveCategories(nextConfig),
    storeService.getInitialContext(nextConfig),
    bannerService.getStorefrontBanners({ placement: "HOME_HERO" }, nextConfig),
  ]);

  const initialProducts = await catalogService.getProducts({
    limit: 50,
    storeId: initialContext?.browsingStoreId,
    next: nextConfig,
  });

  return (
    <>
      <WebsiteJsonLd />
      <HomeView
        initialCategories={initialCategories}
        initialProducts={initialProducts}
        initialBanners={initialBanners}
      />
    </>
  );
}
