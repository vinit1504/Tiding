import React from "react";
import { JsonLd } from "./json-ld";
import { Product } from "@/types/product";
import { SITE_CONFIG } from "@/lib/constants/site-config";
import { canonicalUrl, cleanSeoText } from "@/lib/seo/metadata";

export function ProductJsonLd({
  product,
  sku,
  images,
  price,
  inStock,
}: {
  product: Product;
  sku?: string;
  images?: string[];
  price?: number;
  inStock?: boolean;
}) {
  const productUrl = canonicalUrl(`/product/${product.slug}`);
  const effectivePrice =
    typeof price === "number" && Number.isFinite(price) ? price : product.price;
  const effectiveInStock =
    typeof inStock === "boolean"
      ? inStock
      : product.isAvailable !== false &&
        product.is_in_stock !== false &&
        (typeof product.stock !== "number" || product.stock > 0);

  const resolvedImages = (
    images && images.length > 0
      ? images
      : [
          product.image_url,
          ...(Array.isArray(product.images)
            ? product.images.map((img) =>
                typeof img === "string" ? img : img?.image_url
              )
            : []),
        ]
  ).filter((img): img is string => Boolean(img && typeof img === "string"));

  const uniqueImages = Array.from(new Set(resolvedImages));
  const cleanDescription = cleanSeoText(product.description);

  const hasValidRating =
    typeof product.rating === "number" &&
    Number.isFinite(product.rating) &&
    product.rating > 0 &&
    typeof product.ratingCount === "number" &&
    Number.isFinite(product.ratingCount) &&
    product.ratingCount > 0;

  const productData: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    url: productUrl,
    ...(uniqueImages.length > 0
      ? { image: uniqueImages.length === 1 ? uniqueImages[0] : uniqueImages }
      : {}),
    ...(cleanDescription ? { description: cleanDescription } : {}),
    sku: sku || product.selected_variant?.sku || product.default_variant?.sku || product.id,
    ...(product.category_name ? { category: product.category_name } : {}),
    brand: {
      "@type": "Brand",
      name: product.brand || SITE_CONFIG.name,
    },
    ...(effectivePrice > 0
      ? {
          offers: {
            "@type": "Offer",
            url: productUrl,
            priceCurrency: "INR",
            price: effectivePrice,
            itemCondition: "https://schema.org/NewCondition",
            availability: effectiveInStock
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
            seller: {
              "@type": "Organization",
              name: SITE_CONFIG.name,
            },
          },
        }
      : {}),
    ...(hasValidRating
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: product.rating,
            reviewCount: product.ratingCount,
          },
        }
      : {}),
  };

  return <JsonLd data={productData} />;
}
