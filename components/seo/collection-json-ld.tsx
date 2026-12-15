import React from "react";
import { JsonLd } from "./json-ld";
import { canonicalUrl, cleanSeoText } from "@/lib/seo/metadata";

export interface CollectionProductItem {
  name: string;
  slug: string;
  image_url?: string;
}

export function CollectionJsonLd({
  name,
  description,
  path,
  products = [],
}: {
  name: string;
  description?: string;
  path: string;
  products?: CollectionProductItem[];
}) {
  const pageUrl = canonicalUrl(path);
  const cleanDescription = cleanSeoText(description);

  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name,
    url: pageUrl,
    ...(cleanDescription ? { description: cleanDescription } : {}),
    isPartOf: {
      "@type": "WebSite",
      "@id": `${canonicalUrl("/")}/#website`,
      url: canonicalUrl("/"),
    },
    ...(products.length > 0
      ? {
          mainEntity: {
            "@type": "ItemList",
            numberOfItems: products.length,
            itemListElement: products.slice(0, 30).map((product, index) => ({
              "@type": "ListItem",
              position: index + 1,
              name: product.name,
              url: canonicalUrl(`/product/${product.slug}`),
              ...(product.image_url ? { image: product.image_url } : {}),
            })),
          },
        }
      : {}),
  };

  return <JsonLd data={data} />;
}
