import React from "react";
import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { BreadcrumbJsonLd } from "@/components/seo/breadcrumb-json-ld";
import { ContactView } from "@/components/contact/contact-view";

export const metadata: Metadata = buildPageMetadata({
  title: "Contact Us & 24x7 Customer Support",
  description:
    "Reach Tiding customer support by helpline, email, or message for help with express grocery orders, refunds, partnerships, and deliveries.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "/" },
          { name: "Contact Support", url: "/contact" },
        ]}
      />
      <ContactView />
    </>
  );
}
