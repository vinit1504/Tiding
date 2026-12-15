"use client";

import React, { useMemo, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useAtomValue, useSetAtom } from "jotai";
import { isLocationModalOpenAtom } from "@/stores/ui-atom";
import { useStoreContext } from "@/hooks/use-store-context";
import {
  CatalogCategory,
  CatalogSubcategory,
  CatalogBrand,
  CatalogProduct,
} from "@/types/catalog";
import { Product } from "@/types/product";
import { SubcategorySidebar } from "./subcategory-sidebar";
import {
  ProductCard,
  ProductCardSkeleton,
} from "@/components/product/product-card";
import {
  useCategoriesQuery,
  useInfiniteSubcategoriesQuery,
  useCatalogProductsQuery,
  useInfiniteCatalogProductsQuery,
} from "@/queries/catalog";
import { useStoreInventoryQuery } from "@/queries/inventory";
import { isUuid } from "@/lib/api/catalog-service";
import {
  ShoppingBag,
  MapPin,
  Zap,
  ChevronRight,
  ArrowUp,
  CheckCircle2,
} from "lucide-react";

interface CategoryPlpViewProps {
  category: CatalogCategory;
  initialSubcategories?: CatalogSubcategory[];
  initialProducts?: CatalogProduct[];
  initialSubcategorySlug?: string | null;
  initialBrands?: CatalogBrand[];
}

const itemsLabel = (n: number) => `${n} ${n === 1 ? "item" : "items"}`;

export function CategoryPlpView({
  category,
  initialSubcategories = [],
  initialProducts = [],
  initialSubcategorySlug = null,
}: CategoryPlpViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const setIsLocationModalOpen = useSetAtom(isLocationModalOpenAtom);
  const {
    activeStoreId,
    browsingStoreName,
    selectedStoreName,
    selectedLocation: location,
    locationSelected,
    isServiceable,
    deliveryConfirmed,
    storeResolutionLoading,
    initialContextLoading,
  } = useStoreContext();

  const subParam = searchParams.get("sub");

  // UI state
  const [mounted, setMounted] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);
  const panelRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  // 1. Fetch categories to resolve real backend UUID if current category only has a slug
  const { data: allCategories } = useCategoriesQuery();
  const resolvedCategory = useMemo(() => {
    const slugMap: Record<string, string> = {
      "dairy-breakfast": "dairy-bread-eggs",
      "dairy-bread-eggs": "dairy-bread-eggs",
      "fruits-vegetables": "vegetables-fruits",
      "vegetables": "vegetables-fruits",
      "fruits": "vegetables-fruits",
      "vegetables-fruits": "vegetables-fruits",
      "staples": "atta-rice-dal",
      "atta-rice-dal": "atta-rice-dal",
      "bakery-breads": "bakery-biscuits",
      "bakery-biscuits": "bakery-biscuits",
      "cold-drinks-juices": "cold-drinks-juices",
      "beverages": "cold-drinks-juices",
      "tea-coffee": "tea-coffee-health-drinks",
      "tea-coffee-health-drinks": "tea-coffee-health-drinks",
      "snacks-munchies": "snacks-munchies",
      "snacks": "snacks-munchies",
    };

    const targetSlug = slugMap[category.slug] || category.slug;
    const matched = allCategories?.find(
      (c) =>
        c.slug === targetSlug ||
        c.slug === category.slug ||
        c.slug.replace(/-/g, "").includes(targetSlug.replace(/-/g, "")) ||
        (isUuid(category.id) && c.id === category.id)
    );
    return matched || category;
  }, [allCategories, category]);

  // Valid category UUID for backend requests
  const rawCatId = searchParams.get("categoryId") || searchParams.get("category_id");
  const categoryUuid: string | undefined = isUuid(rawCatId)
    ? (rawCatId ?? undefined)
    : isUuid(resolvedCategory.id)
      ? (resolvedCategory.id ?? undefined)
      : isUuid(category.id)
        ? (category.id ?? undefined)
        : undefined;

  // 2. Subcategories
  const {
    data: infiniteSubcategoriesData,
    isLoading: isSubcategoriesLoading,
    hasNextPage: hasSubcategoriesNextPage,
    isFetchingNextPage: isFetchingSubcategoriesNextPage,
    fetchNextPage: fetchNextSubcategoriesPage,
  } = useInfiniteSubcategoriesQuery({
    category_id: categoryUuid,
    limit: 20,
  });

  const subcategories = useMemo(() => {
    if (infiniteSubcategoriesData?.pages) {
      const flattened = infiniteSubcategoriesData.pages.flatMap((page) => page.data);
      if (flattened.length > 0) return flattened;
    }
    return initialSubcategories;
  }, [infiniteSubcategoriesData, initialSubcategories]);

  const activeSubcategory = useMemo(() => {
    if (subParam) {
      const match = subcategories.find(
        (s) =>
          s.slug === subParam ||
          s.id === subParam ||
          s.slug.toLowerCase().includes(subParam.toLowerCase()) ||
          subParam.toLowerCase().includes(s.slug.toLowerCase())
      );
      if (match) return match;
    }
    return subcategories[0] || null;
  }, [subParam, subcategories]);

  const subcategoryUuid = isUuid(activeSubcategory?.id) ? activeSubcategory.id : undefined;

  // 3. Effective store ID from centralized store context (selectedStoreId if serviceable, else browsingStoreId)
  const storeId: string = activeStoreId && isUuid(activeStoreId) ? activeStoreId : "";

  const { data: inventoryData } = useStoreInventoryQuery(storeId, { page: 1, limit: 100 });

  // Wait until category UUID, initial subcategories, and active store ID resolve
  const canFetchProducts =
    Boolean(categoryUuid) && !isSubcategoriesLoading && Boolean(storeId);

  // 4. Fetch products with default 50 items and auto-scroll pagination
  const {
    data: infiniteProductsData,
    isLoading: isProductsLoading,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useInfiniteCatalogProductsQuery(
    {
      categoryId: categoryUuid,
      category_id: categoryUuid,
      subcategoryId: subcategoryUuid,
      subcategory_id: subcategoryUuid,
      storeId: storeId,
      store_id: storeId,
      limit: 50,
    },
    { enabled: canFetchProducts }
  );

  const rawProducts = useMemo(() => {
    if (infiniteProductsData?.pages) {
      return infiniteProductsData.pages.flatMap((page) => page.data);
    }
    const matchesInitialSub =
      (!subParam && !initialSubcategorySlug) ||
      activeSubcategory?.slug === initialSubcategorySlug ||
      activeSubcategory?.id === initialSubcategorySlug;
    if (matchesInitialSub && initialProducts.length > 0) {
      return initialProducts;
    }
    return [];
  }, [infiniteProductsData, initialProducts, subParam, initialSubcategorySlug, activeSubcategory]);

  // 5. Map products directly from API response
  const products: Product[] = useMemo(() => {
    if (!rawProducts || !Array.isArray(rawProducts)) return [];

    return rawProducts.map((p) => {
      const defaultVarId = p.default_variant?.id || p.variants?.[0]?.id;
      const invMatch = inventoryData?.find(
        (inv) =>
          (defaultVarId && inv.product_variant_id === defaultVarId) ||
          inv.product_variant_id === p.id ||
          inv.product_variant_id === p.slug ||
          p.variants?.some((v: any) => v.id === inv.product_variant_id)
      );

      const invStock = invMatch
        ? Math.max(0, Number(invMatch.stock_quantity ?? 0) - Number(invMatch.reserved_quantity ?? 0))
        : null;
      const invAvail = invMatch
        ? invMatch.is_available !== false && (invStock ?? 0) > 0
        : null;

      const catalogInStock =
        p.isAvailable !== false &&
        p.is_in_stock !== false &&
        typeof p.stock === "number" &&
        p.stock > 0;

      // Trust store-scoped catalog stock when it already reports in-stock;
      // only let invMatch update when catalog wasn't already explicitly in-stock or invMatch is available.
      const useCatalogStock = catalogInStock && (!invMatch || invAvail === false);
      const effectiveStock = useCatalogStock
        ? p.stock
        : invMatch
          ? (invStock as number)
          : (p.stock ?? 20);
      const effectiveAvailability = useCatalogStock
        ? true
        : invMatch
          ? (invAvail as boolean)
          : (p.isAvailable ?? true);

      const price = Number(p.price || 0);
      const mrp = Number(p.mrp || price);
      const discountPercentage = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : (p.discountPercentage || 0);

      return {
        id: p.id,
        name: p.name,
        slug: p.slug,
        brand: typeof p.brand === "string" ? p.brand : p.brand?.name || "Tiding",
        description: p.description || "",
        image_url: p.image_url,
        images: p.images?.map((img: any) => (typeof img === "string" ? img : img.image_url)) || (p.image_url ? [p.image_url] : []),
        category_id: p.category_id || categoryUuid || "",
        category_name: p.category_name || resolvedCategory.name,
        category_slug: p.category_slug || resolvedCategory.slug,
        subcategory_id: p.subcategory_id || subcategoryUuid || "",
        subcategory_name: p.subcategory_name || activeSubcategory?.name || "",
        price,
        mrp,
        discountPercentage,
        unit: p.unit || "1 pack",
        stock: effectiveStock,
        isAvailable: effectiveAvailability,
        deliveryEtaMinutes: p.deliveryEtaMinutes || location?.deliveryEtaMinutes || 15,
        rating: p.rating,
        ratingCount: p.ratingCount,
        variants: p.variants?.map((v: any) => ({
          id: v.id,
          sku: v.sku || v.id,
          unit: v.variant_name || v.unit || p.unit || "1 pack",
          price: Number(v.selling_price || price),
          mrp: Number(v.mrp || mrp),
          discountPercentage: v.mrp > v.selling_price ? Math.round(((v.mrp - v.selling_price) / v.mrp) * 100) : 0,
          stock: v.stock_quantity || 10,
          isAvailable: v.is_available ?? v.is_in_stock ?? true,
          image_url: v.image_url,
        })),
      };
    });
  }, [
    rawProducts,
    inventoryData,
    categoryUuid,
    subcategoryUuid,
    resolvedCategory,
    activeSubcategory,
    location,
  ]);

  // Out of stock items always go to the end of the list
  const displayProducts = useMemo(() => {
    const isOut = (pr: Product) =>
      pr.isAvailable === false || (typeof pr.stock === "number" && pr.stock <= 0);
    return [...products].sort((a, b) => Number(isOut(a)) - Number(isOut(b)));
  }, [products]);

  // Clean URL without triggering full server component re-fetches
  useEffect(() => {
    if (typeof window !== "undefined" && (searchParams.has("categoryId") || searchParams.has("category_id"))) {
      const cleanParams = new URLSearchParams(searchParams.toString());
      cleanParams.delete("categoryId");
      cleanParams.delete("category_id");
      const query = cleanParams.toString();
      const newUrl = query ? `${pathname}?${query}` : pathname;
      window.history.replaceState(null, "", newUrl);
    }
  }, [pathname, searchParams]);

  const handleSelectSubcategory = (subId: string, slug: string) => {
    const cleanSub = slug || subId;
    if (cleanSub) {
      router.replace(`${pathname}?sub=${cleanSub}`, { scroll: false });
    } else {
      router.replace(pathname, { scroll: false });
    }
  };

  // Scroll product panel to top when subcategory changes
  useEffect(() => {
    panelRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [activeSubcategory?.id]);

  // Scroll handler: compact header, back-to-top button, progress line, and auto-fetch next page on scroll
  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const isScrolled = el.scrollTop > 12;
    const isFar = el.scrollTop > 500;
    setScrolled((prev) => (prev === isScrolled ? prev : isScrolled));
    setShowTop((prev) => (prev === isFar ? prev : isFar));

    // Auto-call API for next page of products when scrolling near bottom
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 400) {
      if (hasNextPage && !isFetchingNextPage) {
        fetchNextPage();
      }
    }

    // Update the progress line without re-rendering the cards
    const max = el.scrollHeight - el.clientHeight;
    if (progressRef.current) {
      progressRef.current.style.transform = `scaleX(${max > 0 ? el.scrollTop / max : 0})`;
    }
  };

  // IntersectionObserver to auto-fetch next page when scrolling sentinel into view
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      {
        root: panelRef.current,
        rootMargin: "300px",
      }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const [headerHeight, setHeaderHeight] = React.useState(75);

  // Measure header height & lock outer body scroll
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const header = document.querySelector("header");
    if (header) {
      const updateHeight = () => {
        const rect = header.getBoundingClientRect();
        if (rect.height > 0) {
          setHeaderHeight(rect.height);
        }
      };
      updateHeight();
      const ro = new ResizeObserver(updateHeight);
      ro.observe(header);

      return () => {
        ro.disconnect();
        document.body.style.overflow = originalOverflow;
      };
    }

    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  const effectiveLocationSelected = mounted && locationSelected;
  const effectiveServiceable = mounted && isServiceable;
  const effectiveDeliveryConfirmed = mounted && deliveryConfirmed;
  const effectiveStoreResolutionLoading = mounted && storeResolutionLoading;

  const eta = location?.deliveryEtaMinutes || 15;
  const title = activeSubcategory?.name || resolvedCategory.name;
  const outOfStockCount = displayProducts.filter(
    (pr) => pr.isAvailable === false || (typeof pr.stock === "number" && pr.stock <= 0)
  ).length;
  const inStockCount = displayProducts.length - outOfStockCount;

  const isProductsContentLoading =
    effectiveStoreResolutionLoading ||
    (mounted && initialContextLoading && displayProducts.length === 0) ||
    (displayProducts.length === 0 &&
      (isProductsLoading || !categoryUuid || isSubcategoriesLoading || !storeId));

  // 7 cards per row on desktop (lg+), with reduced space between cards to eliminate dead space
  const gridClass =
    "grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2 md:grid-cols-4 md:gap-2 lg:grid-cols-7 gap-y-3 sm:gap-y-3.5 [&>*]:min-w-0";

  return (
    <div
      style={{ height: `calc(100dvh - ${headerHeight}px)` }}
      className="flex w-full flex-col overflow-hidden bg-gradient-to-b from-[#EEF3F0] to-[#F4F6F8] p-2 dark:from-neutral-950 dark:to-neutral-950 sm:p-3 md:p-3.5"
    >
      <div className="mx-auto flex h-full w-full max-w-7xl flex-row overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_8px_30px_-12px_rgba(15,23,42,0.15)] dark:border-neutral-800 dark:bg-neutral-900">
        {/* Left Subcategory Rail */}
        <SubcategorySidebar
          categorySlug={resolvedCategory.slug}
          subcategories={subcategories}
          selectedSubcategoryId={activeSubcategory?.slug || activeSubcategory?.id}
          onSelectSubcategory={handleSelectSubcategory}
          isLoading={isSubcategoriesLoading && subcategories.length === 0 && !categoryUuid}
          hasNextPage={hasSubcategoriesNextPage}
          isFetchingNextPage={isFetchingSubcategoriesNextPage}
          onLoadMore={fetchNextSubcategoriesPage}
          className="h-full"
        />

        {/* Right Product Panel */}
        <div className="relative h-full min-w-0 flex-1">
          <div
            ref={panelRef}
            onScroll={handleScroll}
            className="h-full overflow-y-auto bg-[#F6F8F6] px-2.5 pb-24 dark:bg-neutral-900 sm:px-4 md:px-5"
          >
            {/* STICKY HEADER (gets compact when you scroll) */}
            <div
              className={`sticky top-0 z-30 -mx-2.5 mb-3 border-b border-slate-100 bg-white/90 px-2.5 backdrop-blur-md transition-all duration-300 dark:border-neutral-800 dark:bg-neutral-900/90 sm:-mx-4 sm:mb-4 sm:px-4 md:-mx-5 md:px-5 ${scrolled
                  ? "py-2 shadow-[0_6px_16px_-10px_rgba(15,23,42,0.25)]"
                  : "pb-3.5 pt-3.5 sm:pt-5"
                }`}
            >
              {/* Breadcrumb (hides when scrolled) */}
              <nav
                aria-label="Breadcrumb"
                className={`flex items-center gap-1 overflow-hidden text-[11px] font-semibold text-slate-400 transition-all duration-300 ${scrolled ? "mb-0 max-h-0 opacity-0" : "mb-1.5 max-h-5 opacity-100"
                  }`}
              >
                <Link href="/" className="hover:text-[#18A818]">
                  Home
                </Link>
                <ChevronRight className="h-3 w-3 shrink-0" />
                <Link
                  href={`/category/${resolvedCategory.slug}`}
                  prefetch={false}
                  className="max-w-[40%] truncate hover:text-[#18A818]"
                >
                  {resolvedCategory.name}
                </Link>
                {activeSubcategory?.name && (
                  <>
                    <ChevronRight className="h-3 w-3 shrink-0" />
                    <span className="truncate text-slate-600">
                      {activeSubcategory.name}
                    </span>
                  </>
                )}
              </nav>

              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h1
                      className={`truncate font-black tracking-tight text-[var(--text-primary)] transition-all duration-300 ${scrolled
                          ? "text-base sm:text-lg"
                          : "text-lg sm:text-xl md:text-2xl"
                        }`}
                    >
                      {title}
                    </h1>
                    <span
                      suppressHydrationWarning
                      className="shrink-0 rounded-full bg-[#18A818]/10 px-2 py-0.5 text-[11px] font-bold text-[#18A818]"
                    >
                      {itemsLabel(displayProducts.length)}
                    </span>
                  </div>

                  {/* Store line (hides when scrolled) */}
                  <div
                    suppressHydrationWarning
                    className={`flex items-center gap-2 overflow-hidden text-xs font-medium text-[var(--text-muted)] transition-all duration-300 ${scrolled ? "max-h-0 opacity-0" : "mt-1 max-h-5 opacity-100"
                      }`}
                  >
                    <span className="flex min-w-0 items-center gap-1" suppressHydrationWarning>
                      <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                      <span className="truncate" suppressHydrationWarning>
                        {!effectiveLocationSelected
                          ? `${(mounted && browsingStoreName) || "Default Store"} · Delivery availability not confirmed`
                          : effectiveServiceable
                          ? selectedStoreName || location?.darkStoreName || "Delivery Store"
                          : "Sorry, delivery is not available at this location."}
                      </span>
                    </span>
                    {mounted && !isProductsLoading && outOfStockCount > 0 && (
                      <span className="shrink-0 text-slate-400">
                        · {inStockCount} available
                      </span>
                    )}
                  </div>
                </div>

                {/* Delivery ETA / Location Selector pill */}
                {effectiveLocationSelected && effectiveServiceable && effectiveDeliveryConfirmed ? (
                  <span
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#18A818] to-[#2BC12B] px-3 py-1.5 text-[11px] font-extrabold text-white shadow-sm sm:text-xs"
                  >
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white/70" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
                    </span>
                    <Zap className="h-3.5 w-3.5 fill-white" />
                    <span>{eta} mins</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsLocationModalOpen(true)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold shadow-2xs transition-colors cursor-pointer sm:text-xs ${
                      effectiveLocationSelected && !effectiveServiceable
                        ? "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                        : "border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                    }`}
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    <span>{effectiveLocationSelected ? "Change location" : "Select location"}</span>
                  </button>
                )}
              </div>

              {/* Scroll progress line */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-transparent">
                <div
                  ref={progressRef}
                  className="h-full origin-left scale-x-0 bg-[#18A818]"
                />
              </div>
            </div>

            {/* PRODUCT GRID */}
            {isProductsContentLoading ? (
              <div className={gridClass}>
                {Array.from({ length: 14 }).map((_, i) => (
                  <ProductCardSkeleton key={i} />
                ))}
              </div>
            ) : displayProducts.length > 0 ? (
              <>
                <div className={gridClass}>
                  {displayProducts.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>

                {/* Auto-scroll Sentinel */}
                <div ref={sentinelRef} className="h-6 w-full pointer-events-none" />

                {/* Skeletons while auto-fetching next page on scroll */}
                {isFetchingNextPage && (
                  <div className="mt-4 space-y-3">
                    <div className={gridClass}>
                      {Array.from({ length: 7 }).map((_, i) => (
                        <ProductCardSkeleton key={`next-page-skeleton-${i}`} />
                      ))}
                    </div>
                    <p className="text-center text-xs font-semibold text-[#18A818] animate-pulse">
                      Loading next page products...
                    </p>
                  </div>
                )}

                {/* End of list (when all pages are fetched) */}
                {!hasNextPage && displayProducts.length >= 8 && (
                  <div className="mt-10 flex flex-col items-center gap-1.5 text-center">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#18A818]/10 text-[#18A818]">
                      <CheckCircle2 className="h-5 w-5" />
                    </span>
                    <p className="text-xs font-bold text-slate-600">
                      You&apos;ve seen all {itemsLabel(displayProducts.length)}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Pick another subcategory from the left to keep shopping
                    </p>
                  </div>
                )}
              </>
            ) : (
              <div className="flex flex-col items-center justify-center space-y-3 py-24 text-center">
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-b from-slate-100 to-slate-50 text-slate-400 ring-8 ring-slate-50">
                  <ShoppingBag className="h-9 w-9" />
                </div>
                <h3 className="text-base font-bold text-slate-700">No products found</h3>
                <p className="max-w-xs text-xs text-slate-400">
                  No items are available in this subcategory for the selected store.
                </p>
              </div>
            )}
          </div>

          {/* BACK TO TOP */}
          <button
            onClick={() =>
              panelRef.current?.scrollTo({ top: 0, behavior: "smooth" })
            }
            aria-label="Back to top"
            className={`absolute bottom-20 right-4 z-40 flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 text-white shadow-lg transition-all duration-300 hover:bg-[#18A818] active:scale-90 sm:right-6 ${showTop
                ? "translate-y-0 opacity-100"
                : "pointer-events-none translate-y-4 opacity-0"
              }`}
          >
            <ArrowUp className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}