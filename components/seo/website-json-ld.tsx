import React from "react";
import { JsonLd } from "./json-ld";
import { SITE_CONFIG } from "@/lib/constants/site-config";
import { canonicalUrl } from "@/lib/seo/metadata";

export function WebsiteJsonLd() {
  const baseUrl = canonicalUrl("/");

  const organizationData = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${baseUrl}/#organization`,
    name: SITE_CONFIG.name,
    url: baseUrl,
    logo: {
      "@type": "ImageObject",
      url: SITE_CONFIG.logoUrl,
    },
    email: SITE_CONFIG.supportEmail,
    telephone: SITE_CONFIG.supportPhone,
    contactPoint: [
      {
        "@type": "ContactPoint",
        telephone: SITE_CONFIG.supportPhone,
        email: SITE_CONFIG.supportEmail,
        contactType: "customer service",
        areaServed: "IN",
        availableLanguage: ["English", "Hindi"],
      },
    ],
  };

  const websiteData = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${baseUrl}/#website`,
    name: SITE_CONFIG.name,
    alternateName: `${SITE_CONFIG.name} - ${SITE_CONFIG.tagline}`,
    url: baseUrl,
    description: SITE_CONFIG.description,
    publisher: {
      "@id": `${baseUrl}/#organization`,
    },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${baseUrl}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <>
      <JsonLd data={organizationData} />
      <JsonLd data={websiteData} />
    </>
  );
}
