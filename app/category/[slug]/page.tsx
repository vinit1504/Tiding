import React, { Suspense, cache } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { catalogService, isUuid } from "@/lib/api/catalog-service";
import { storeService } from "@/lib/api/store-service";
import { CategoryPlpView } from "@/components/category/category-plp-view";
import { CategoryPlpSkeleton } from "@/components/category/category-plp-skeleton";
import { BreadcrumbJsonLd } from "@/components/seo/breadcrumb-json-ld";
import { CollectionJsonLd } from "@/components/seo/collection-json-ld";
import { SITE_CONFIG } from "@/lib/constants/site-config";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { CatalogCategory } from "@/types/catalog";
import type { Metadata } from "next";

export const revalidate = 120;

export async function generateStaticParams() {
  const categories = await catalogService.getAllActiveCategories({
    revalidate: 120,
  });
  return categories.map((category) => ({
    slug: category.slug,
  }));
}

const getCachedCategoryResult = cache(async (slug: string) =>
  catalogService.getCategoryForSsr(slug, { revalidate: 120 })
);

function formatSlugFallbackName(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const result = await getCachedCategoryResult(slug);

  if (result.status === "not_found") {
    notFound();
  }

  if (result.status === "found" && result.redirectedFromAlias) {
    permanentRedirect(`/category/${result.canonicalSlug}`);
  }

  const category = result.status === "found" ? result.category : null;
  const canonicalSlug = category?.slug || slug;
  const categoryName = category?.name || formatSlugFallbackName(slug);
  const title =
    category?.seo_title ||
    category?.meta_title ||
    `${categoryName} - Online Grocery Delivery`;
  const description =
    category?.seo_description ||
    category?.meta_description ||
    category?.description ||
    `Shop fresh ${categoryName.toLowerCase()} online at ${SITE_CONFIG.name}. Delivered to your doorstep with express delivery.`;

  return buildPageMetadata({
    title,
    description,
    path: `/category/${canonicalSlug}`,
    image: category?.image_url || category?.icon_url,
    imageAlt: `${categoryName} on ${SITE_CONFIG.name}`,
  });
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await getCachedCategoryResult(slug);

  if (result.status === "not_found") {
    notFound();
  }

  if (result.status === "found" && result.redirectedFromAlias) {
    permanentRedirect(`/category/${result.canonicalSlug}`);
  }

  const category: CatalogCategory =
    result.status === "found"
      ? result.category
      : {
          id: `cat-${slug}`,
          name: formatSlugFallbackName(slug),
          slug,
          is_active: true,
        };

  let initialSubcategories: Awaited<
    ReturnType<typeof catalogService.getSubcategories>
  > = [];
  let initialProducts: Awaited<
    ReturnType<typeof catalogService.getProducts>
  > = [];

  if (isUuid(category.id)) {
    const [subs, initialContext] = await Promise.all([
      catalogService.getSubcategories({
        category_id: category.id,
        limit: 20,
        next: { revalidate: 120 },
      }),
      storeService.getInitialContext({ revalidate: 120 }),
    ]);
    initialSubcategories = subs;

    const activeSub = initialSubcategories[0];

    initialProducts = await catalogService.getProducts({
      categoryId: category.id,
      subcategoryId: activeSub && isUuid(activeSub.id) ? activeSub.id : undefined,
      storeId: initialContext?.browsingStoreId,
      limit: 50,
      next: { revalidate: 120 },
    });
  }

  const categoryDescription =
    category.description ||
    `Order fresh ${category.name.toLowerCase()} online with express doorstep delivery on ${SITE_CONFIG.name}.`;

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "/" },
          { name: "Categories", url: "/categories" },
          { name: category.name, url: `/category/${category.slug}` },
        ]}
      />
      <CollectionJsonLd
        name={`${category.name} | ${SITE_CONFIG.name}`}
        description={categoryDescription}
        path={`/category/${category.slug}`}
        products={initialProducts.map((p) => ({
          name: p.name,
          slug: p.slug,
          image_url: p.image_url,
        }))}
      />

      <Suspense fallback={<CategoryPlpSkeleton />}>
        <CategoryPlpView
          category={category}
          initialSubcategories={initialSubcategories}
          initialProducts={initialProducts}
          initialSubcategorySlug={initialSubcategories[0]?.slug || null}
          initialBrands={[]}
        />
      </Suspense>
    </>
  );
}
