import React from "react";
import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { ChevronRight } from "lucide-react";
import { catalogService } from "@/lib/api/catalog-service";
import { SITE_CONFIG } from "@/lib/constants/site-config";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { BreadcrumbJsonLd } from "@/components/seo/breadcrumb-json-ld";
import { CollectionJsonLd } from "@/components/seo/collection-json-ld";
import { sanitizeImageUrl } from "@/lib/utils/image-fallback";

export const revalidate = 300;

export const metadata: Metadata = buildPageMetadata({
  title: "All Grocery Categories - Fresh Vegetables, Dairy & Daily Staples",
  description: `Browse all fresh grocery categories on ${SITE_CONFIG.name}. Shop vegetables, fruits, dairy, bakery, snacks, beverages, and daily household essentials.`,
  path: "/categories",
});

export default async function CategoriesDirectoryPage() {
  const categories = await catalogService.getAllActiveCategories({
    revalidate: 300,
  });

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "/" },
          { name: "All Categories", url: "/categories" },
        ]}
      />
      <CollectionJsonLd
        name={`All Grocery Categories | ${SITE_CONFIG.name}`}
        description={`Explore all active grocery categories on ${SITE_CONFIG.name}.`}
        path="/categories"
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
          <Link href="/" className="hover:text-[#18A818]">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="text-slate-900 font-semibold">All Categories</span>
        </nav>

        <div className="border-b border-[var(--border)] pb-5">
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[var(--text-primary)]">
            Shop by Category
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)]">
            Explore farm-fresh produce, daily dairy, pantry staples, and household essentials delivered fast.
          </p>
        </div>

        {categories.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {categories.map((category) => {
              const imageSrc = sanitizeImageUrl(
                category.image_url || category.icon_url
              );
              return (
                <Link
                  key={category.id}
                  href={`/category/${category.slug}`}
                  className="group flex flex-col items-center rounded-2xl border border-[var(--border)] bg-white p-4 text-center shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#18A818]/40 hover:shadow-md"
                >
                  <div className="relative mb-3 aspect-square w-24 sm:w-28 overflow-hidden rounded-2xl bg-slate-50 flex items-center justify-center">
                    {imageSrc ? (
                      <Image
                        src={imageSrc}
                        alt={`${category.name} - shop on ${SITE_CONFIG.name}`}
                        fill
                        loading="lazy"
                        sizes="112px"
                        className="object-contain p-2 transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <span className="text-4xl">{category.icon || "🛒"}</span>
                    )}
                  </div>
                  <h2 className="text-sm font-bold text-[var(--text-primary)] group-hover:text-[#18A818] transition-colors">
                    {category.name}
                  </h2>
                  {category.description && (
                    <p className="mt-1 line-clamp-2 text-[11px] text-[var(--text-muted)]">
                      {category.description}
                    </p>
                  )}
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-[var(--border)] bg-white p-10 text-center space-y-3">
            <p className="text-sm font-bold text-[var(--text-primary)]">
              Categories are currently loading.
            </p>
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#18A818] hover:underline"
            >
              Return to Homepage
            </Link>
          </div>
        )}
      </div>
    </>
  );
}
