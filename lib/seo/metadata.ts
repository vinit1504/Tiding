import type { Metadata } from "next";
import { SITE_CONFIG } from "@/lib/constants/site-config";

/**
 * Normalizes a path or URL into an absolute canonical URL without trailing slashes
 * (except for the root domain).
 */
export function canonicalUrl(path: string = "/"): string {
  const base = SITE_CONFIG.url.replace(/\/+$/, "");
  if (!path || path === "/") {
    return base;
  }
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const withoutTrailing = cleanPath.replace(/\/+$/, "");
  return `${base}${withoutTrailing || ""}`;
}

/**
 * Strips HTML tags and collapses whitespace for safe meta descriptions and JSON-LD.
 */
export function cleanSeoText(text?: string | null): string {
  if (!text || typeof text !== "string") return "";
  return text
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Truncates text cleanly on word boundaries for meta descriptions (~155 chars).
 */
export function truncateSeoDescription(
  text?: string | null,
  maxLength: number = 158
): string {
  const cleaned = cleanSeoText(text);
  if (!cleaned) return "";
  if (cleaned.length <= maxLength) return cleaned;
  const sliced = cleaned.slice(0, maxLength - 1);
  const lastSpace = sliced.lastIndexOf(" ");
  return `${(lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

export function isPublishableCategory(category: any): boolean {
  if (!category || typeof category !== "object") return false;
  if (!category.id || !category.slug || category.slug === "all") return false;
  if (category.is_active === false) return false;
  if (category.deleted_at) return false;
  if (category.status && !["ACTIVE", "PUBLISHED"].includes(String(category.status).toUpperCase())) {
    return false;
  }
  return true;
}

export function isPublishableProduct(product: any): boolean {
  if (!product || typeof product !== "object") return false;
  if (!product.id || !product.slug) return false;
  if (product.is_active === false) return false;
  if (product.deleted_at) return false;
  if (product.status && !["ACTIVE", "PUBLISHED"].includes(String(product.status).toUpperCase())) {
    return false;
  }
  return true;
}

export interface BuildPageMetadataOptions {
  title: string;
  description: string;
  path: string;
  image?: string | null;
  imageAlt?: string;
  keywords?: string[];
  noIndex?: boolean;
  follow?: boolean;
  type?: "website" | "article";
  useAbsoluteTitle?: boolean;
}

/**
 * Builds consistent Next.js Metadata with canonical URL, Open Graph, Twitter cards,
 * and robots configuration.
 */
export function buildPageMetadata({
  title,
  description,
  path,
  image,
  imageAlt,
  keywords,
  noIndex = false,
  follow = !noIndex,
  type = "website",
  useAbsoluteTitle = false,
}: BuildPageMetadataOptions): Metadata {
  const url = canonicalUrl(path);
  const cleanDescription = truncateSeoDescription(description) || SITE_CONFIG.description;
  const ogImages = image
    ? [{ url: image, alt: imageAlt || title }]
    : undefined;

  return {
    title: useAbsoluteTitle ? { absolute: title } : title,
    description: cleanDescription,
    ...(keywords && keywords.length > 0 ? { keywords } : {}),
    alternates: {
      canonical: url,
    },
    robots: noIndex
      ? {
          index: false,
          follow,
          googleBot: {
            index: false,
            follow,
          },
        }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-video-preview": -1,
            "max-image-preview": "large",
            "max-snippet": -1,
          },
        },
    openGraph: {
      type,
      locale: "en_IN",
      url,
      siteName: SITE_CONFIG.name,
      title,
      description: cleanDescription,
      ...(ogImages ? { images: ogImages } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: cleanDescription,
      ...(image ? { images: [image] } : {}),
    },
  };
}
