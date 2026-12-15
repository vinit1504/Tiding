import React, { Suspense, cache } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { catalogService, isUuid } from "@/lib/api/catalog-service";
import { storeService } from "@/lib/api/store-service";
import { ProductJsonLd } from "@/components/seo/product-json-ld";
import { BreadcrumbJsonLd } from "@/components/seo/breadcrumb-json-ld";
import { ProductDetailView } from "@/components/product/product-detail-view";
import { formatCurrency } from "@/lib/utils";
import { SITE_CONFIG } from "@/lib/constants/site-config";
import {
  buildPageMetadata,
  cleanSeoText,
  isPublishableProduct,
} from "@/lib/seo/metadata";
import { Product } from "@/types/product";
import type { Metadata } from "next";

export const revalidate = 60;

type PageProps = {
  params: Promise<{ slug: string }>;
};

const getCachedProductDetail = cache(async (slug: string) => {
  const initialContext = await storeService.getInitialContext({ revalidate: 60 });
  return unwrap(
    await catalogService.getProductByIdOrSlug(
      slug,
      initialContext?.browsingStoreId,
      undefined,
      { revalidate: 60 }
    )
  );
});

const calcDiscount = (price: number, mrp: number) =>
  mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;

function unwrap(res: any) {
  if (res && typeof res === "object" && res.data && res.data.id) return res.data;
  return res;
}

function toImageUrls(imgs: any[] | undefined, singleUrl?: string): string[] {
  const list = (imgs ?? [])
    .slice()
    .sort(
      (a, b) =>
        (b?.is_primary ? 1 : 0) - (a?.is_primary ? 1 : 0) ||
        (a?.display_order ?? 0) - (b?.display_order ?? 0)
    )
    .map((i) => (typeof i === "string" ? i : i?.image_url))
    .filter(Boolean);

  if (singleUrl && !list.includes(singleUrl)) {
    list.unshift(singleUrl);
  }
  return list;
}

function pickVariant(raw: any) {
  const list: any[] = raw.variants ?? [];
  return (
    list.find((v) => v.id === raw.selected_variant_id) ||
    list.find((v) => v.id === raw.default_variant_id) ||
    list.find((v) => v.is_default) ||
    list.find((v) => v.status === "ACTIVE") ||
    list[0] ||
    null
  );
}

function mapVariant(v: any, fallbackImage?: string) {
  const single = typeof v.image_url === "string" ? v.image_url : undefined;
  const imgs = toImageUrls(v.images, single);
  const variantImg = imgs[0] ?? single ?? fallbackImage;
  const allImgs = imgs.length > 0 ? imgs : variantImg ? [variantImg] : [];
  const attr = v.attributes?.[0];
  const unit: string =
    attr?.display_value || attr?.value || v.unit || v.variant_name || "1 pack";

  const rawStock = v.stock_quantity ?? v.stock;
  const hasStock = typeof rawStock === "number" && !isNaN(rawStock);
  const oos =
    v.is_in_stock === false ||
    v.is_available === false ||
    v.isAvailable === false ||
    (v.status && v.status !== "ACTIVE") ||
    (hasStock && rawStock <= 0);
  const stock = hasStock ? rawStock : oos ? 0 : 10;
  const selling = Number(v.selling_price ?? v.price ?? 0);

  return {
    id: v.id,
    sku: v.sku,
    barcode: v.barcode,
    slug: v.slug,
    is_default: v.is_default,
    status: v.status,
    unit,
    variant_name: unit,
    full_name: v.full_name || v.variant_name,
    price: selling,
    selling_price: selling,
    mrp: Number(v.mrp ?? selling),
    weight_in_grams: v.weight_in_grams,
    stock,
    stock_quantity: stock,
    isAvailable: !oos,
    is_in_stock: !oos,
    image_url: variantImg,
    images: allImgs,
    attributes: v.attributes ?? [],
  };
}

export async function generateStaticParams() {
  const initialContext = await storeService.getInitialContext({ revalidate: 120 });
  const products = await catalogService.getProducts({
    limit: 100,
    storeId: initialContext?.browsingStoreId,
    next: { revalidate: 120 },
  });
  return products
    .filter((p) => isPublishableProduct(p))
    .map((p) => ({ slug: p.slug }));
}

// ---------- metadata ----------
export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const raw: any = await getCachedProductDetail(slug);

  if (!raw || !isPublishableProduct(raw)) {
    notFound();
  }

  if (raw.slug && slug !== raw.slug) {
    permanentRedirect(`/product/${raw.slug}`);
  }

  const canonicalSlug = raw.slug || slug;
  const v = pickVariant(raw);
  const price = Number(v?.selling_price ?? v?.price ?? raw.price ?? 0);
  const unit = v?.unit || v?.variant_name || raw.unit;
  const image =
    toImageUrls(v?.images, v?.image_url)[0] ??
    toImageUrls(raw.images, raw.image_url)[0] ??
    toImageUrls(raw.variants?.flatMap((x: any) => x.images ?? []))[0];

  const title =
    raw.seo_title ||
    raw.meta_title ||
    `${raw.name}${unit ? ` (${unit})` : ""}${
      price > 0 ? ` - ${formatCurrency(price)}` : ""
    }`;

  const cleanedDesc = cleanSeoText(raw.description);
  const description =
    raw.seo_description ||
    raw.meta_description ||
    cleanedDesc ||
    `Buy ${raw.name}${unit ? ` (${unit})` : ""} online at ${SITE_CONFIG.name}${
      price > 0 ? ` for ${formatCurrency(price)}` : ""
    } with express doorstep delivery.`;

  return buildPageMetadata({
    title,
    description,
    path: `/product/${canonicalSlug}`,
    image,
    imageAlt: raw.name,
  });
}

// ---------- page ----------
export default async function ProductDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const raw: any = await getCachedProductDetail(slug);

  if (!raw || !isPublishableProduct(raw)) {
    notFound();
  }

  if (raw.slug && slug !== raw.slug) {
    permanentRedirect(`/product/${raw.slug}`);
  }

  const brandName =
    typeof raw.brand === "string" ? raw.brand : raw.brand?.name || "Tiding";
  const rawVariants: any[] = raw.variants ?? [];
  const selectedRaw = pickVariant(raw);

  const productBaseImages = toImageUrls(raw.images, raw.image_url);
  const selectedVariantImages = toImageUrls(
    selectedRaw?.images,
    selectedRaw?.image_url
  );
  const mainImage =
    selectedVariantImages[0] || productBaseImages[0] || raw.image_url;
  const allProductImages = Array.from(
    new Set([...selectedVariantImages, ...productBaseImages])
  ).filter(Boolean);

  const variants = rawVariants.map((v) => mapVariant(v, mainImage));
  const selected =
    variants.find((v) => v.id === selectedRaw?.id) ?? variants[0];
  const defaultVariant =
    variants.find((v) => v.id === raw.default_variant_id) ??
    variants.find((_, i) => rawVariants[i].is_default);

  const price = selected?.selling_price ?? raw.price ?? 0;
  const mrp = selected?.mrp ?? raw.mrp ?? price;
  const inStock = selected ? selected.isAvailable : raw.is_active !== false;

  const category = raw.category ?? {};
  const subcategory = raw.subcategory ?? {};
  const categoryId = category.id ?? raw.category_id ?? "";

  const product = {
    id: raw.id,
    name: raw.name,
    slug: raw.slug,
    brand: brandName,
    description: raw.description || "",
    image_url: mainImage,
    images:
      productBaseImages.length > 0
        ? productBaseImages
        : mainImage
        ? [mainImage]
        : [],
    category_id: categoryId,
    category_name: category.name ?? raw.category_name ?? "Daily Essentials",
    category_slug: category.slug ?? raw.category_slug ?? "essentials",
    subcategory_id: subcategory.id ?? raw.subcategory_id ?? "",
    subcategory_name: subcategory.name ?? raw.subcategory_name ?? "",
    price,
    mrp,
    discountPercentage: calcDiscount(price, mrp),
    unit: selected?.unit ?? raw.unit ?? "1 pack",
    stock: selected?.stock ?? (inStock ? 10 : 0),
    isAvailable: inStock,
    deliveryEtaMinutes: raw.deliveryEtaMinutes || 8,
    rating:
      typeof raw.rating === "number" && raw.rating > 0 ? raw.rating : undefined,
    ratingCount:
      typeof raw.ratingCount === "number" && raw.ratingCount > 0
        ? raw.ratingCount
        : undefined,
    is_veg: raw.food_preference ? raw.food_preference !== "NON_VEG" : true,
    food_preference: raw.food_preference,
    product_type: raw.product_type,
    tags: raw.tags ?? [],
    selected_variant: selected,
    default_variant: defaultVariant,
    variants,
    attributes: selected?.attributes ?? [],
  } as unknown as Product;

  const activeVariantId = selected?.id;
  const initialContext = await storeService.getInitialContext({ revalidate: 120 });
  const [initialVariantDetail, categoryProducts] = await Promise.all([
    activeVariantId && isUuid(activeVariantId)
      ? catalogService.getVariantById(activeVariantId, { revalidate: 60 })
      : Promise.resolve(null),
    catalogService.getProducts({
      category_id: isUuid(categoryId) ? categoryId : undefined,
      storeId: initialContext?.browsingStoreId,
      limit: 10,
      next: { revalidate: 120 },
    }),
  ]);

  const relatedProducts: Product[] = (categoryProducts ?? [])
    .filter((p: any) => p.id !== product.id)
    .slice(0, 5)
    .map((p: any) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      brand: typeof p.brand === "string" ? p.brand : p.brand?.name || "Tiding",
      description: p.description || "",
      image_url: p.image_url,
      category_id: p.category_id || product.category_id,
      category_name: p.category_name || product.category_name,
      category_slug: p.category_slug || product.category_slug,
      subcategory_id: p.subcategory_id || "",
      subcategory_name: p.subcategory_name || "",
      price: p.price,
      mrp: p.mrp,
      discountPercentage: p.discountPercentage || 0,
      unit: p.unit || "1 pack",
      stock: p.stock,
      isAvailable: p.isAvailable,
      deliveryEtaMinutes: p.deliveryEtaMinutes || 8,
      rating: p.rating,
      ratingCount: p.ratingCount,
    }));

  return (
    <>
      <ProductJsonLd
        product={product}
        sku={selected?.sku}
        images={allProductImages}
        price={price}
        inStock={inStock}
      />
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "/" },
          {
            name: product.category_name,
            url: `/category/${product.category_slug}`,
          },
          { name: product.name, url: `/product/${product.slug}` },
        ]}
      />
      <Suspense fallback={null}>
        <ProductDetailView
          product={product}
          initialVariantId={selected?.id}
          initialVariantDetail={initialVariantDetail}
          relatedProducts={relatedProducts}
        />
      </Suspense>
    </>
  );
}
