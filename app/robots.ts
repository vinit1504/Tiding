import { MetadataRoute } from "next";
import { canonicalUrl } from "@/lib/seo/metadata";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/admin/",
          "/cart",
          "/checkout",
          "/checkout/",
          "/orders",
          "/orders/",
          "/account",
          "/account/",
          "/profile",
          "/addresses",
          "/wallet",
          "/wishlist",
          "/wishlist/",
          "/search",
        ],
      },
    ],
    sitemap: canonicalUrl("/sitemap.xml"),
  };
}
