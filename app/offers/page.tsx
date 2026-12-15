import React from "react";
import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { BreadcrumbJsonLd } from "@/components/seo/breadcrumb-json-ld";
import { OffersView } from "@/components/offers/offers-view";

export const metadata: Metadata = buildPageMetadata({
  title: "Coupons, Promo Codes & Grocery Deals",
  description:
    "Discover active Tiding grocery promo codes, coupons, and instant savings on fresh produce, dairy, snacks, and daily essentials.",
  path: "/offers",
});

export default function OffersPage() {
  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "/" },
          { name: "Coupons & Offers", url: "/offers" },
        ]}
      />
      <OffersView />
    </>
  );
}
