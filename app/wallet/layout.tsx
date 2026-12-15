import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Tiding Wallet",
  description: "View your Tiding wallet balance and transaction history.",
  path: "/wallet",
  noIndex: true,
});

export default function WalletLayout({ children }: { children: React.ReactNode }) {
  return children;
}
