import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Saved Addresses",
  description: "Manage your saved delivery addresses on Tiding.",
  path: "/addresses",
  noIndex: true,
});

export default function AddressesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
