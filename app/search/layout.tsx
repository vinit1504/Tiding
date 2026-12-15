import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Search Groceries & Daily Essentials",
  description: "Search fresh fruits, vegetables, dairy, snacks, and household essentials on Tiding.",
  path: "/search",
  noIndex: true,
  follow: true,
});

export default function SearchLayout({ children }: { children: React.ReactNode }) {
  return children;
}
