import React from "react";
import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { BreadcrumbJsonLd } from "@/components/seo/breadcrumb-json-ld";
import { PrivacyPolicyView } from "@/components/privacy/privacy-policy-view";

export const metadata: Metadata = buildPageMetadata({
  title: "Privacy Policy & Data Security",
  description:
    "Read Tiding's privacy policy to understand how we collect, use, and protect your personal data and delivery information.",
  path: "/privacy-policy",
});

export default function PrivacyPolicyPage() {
  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "/" },
          { name: "Privacy Policy", url: "/privacy-policy" },
        ]}
      />
      <PrivacyPolicyView />
    </>
  );
}
