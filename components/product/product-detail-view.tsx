"use client";

import React, { useMemo, useState, useTransition, useEffect, useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Heart, Loader2, MapPin } from "lucide-react";
import { toast } from "sonner";
import { useSetAtom } from "jotai";
import { isLocationModalOpenAtom } from "@/stores";
import type { Product } from "@/types/product";
import type { PublicVariantDetail } from "@/types/catalog";
import { useCart } from "@/hooks/use-cart";
import { useWishlist } from "@/hooks/use-wishlist";
import { useStoreContext } from "@/hooks/use-store-context";
import { useProductDetailQuery } from "@/queries/catalog/use-product-detail-query";
import { useVariantDetailQuery } from "@/queries/catalog/use-variant-detail-query";

import {
  CartControl,
  ProductGallery,
  ProductHeader,
  ProductVariantSelector,
  ProductPriceSection,
  ProductDetailsAccordion,
  ProductWhyShop,
  ProductMobileBar,
  ProductRelatedShelf,
} from "./detail";

export interface ProductDetailViewProps {
  product: Product;
  initialVariantId?: string;
  initialVariantDetail?: PublicVariantDetail | null;
  relatedProducts?: Product[];
}

export function ProductDetailView({
  product,
  initialVariantId,
  initialVariantDetail,
  relatedProducts = [],
}: ProductDetailViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  const urlVariantParam = searchParams.get("variantId") || searchParams.get("variant") || undefined;

  // Cart & Wishlist hooks
  const { items: cartItems = [], addToCart, updateQuantity, removeItem } = useCart();
  const { isWishlisted, isItemPending, toggleWishlist } = useWishlist();
  const setIsLocationModalOpen = useSetAtom(isLocationModalOpenAtom);
  const {
    browsingStoreName,
    selectedLocation,
    locationSelected,
    isServiceable,
    deliveryConfirmed,
    storeResolutionLoading,
    resolutionError,
  } = useStoreContext();

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const { data: storeScopedProduct, isFetching: isStoreProductFetching } =
    useProductDetailQuery(product.slug || product.id, urlVariantParam ?? initialVariantId, product);

  const effectiveProduct = storeScopedProduct || product;
  const p: any = effectiveProduct;
  const variants: any[] = p.variants ?? [];

  // Active Variant State
  const [variantId, setVariantId] = useState<string | undefined>(
    urlVariantParam ?? initialVariantId ?? p.selected_variant?.id ?? variants[0]?.id
  );

  useEffect(() => {
    if (urlVariantParam && variants.some((v) => v.id === urlVariantParam)) {
      setVariantId(urlVariantParam);
    }
  }, [urlVariantParam, variants]);

  const baseActive: any =
    variants.find((v) => v.id === variantId) ?? p.selected_variant ?? variants[0] ?? null;

  const { data: liveVariantDetail, isFetching: isVariantLoading } = useVariantDetailQuery(
    baseActive?.id,
    baseActive?.id && initialVariantDetail?.id === baseActive.id
      ? initialVariantDetail
      : undefined
  );

  // Merge full public variant details (/catalog/variants/:variantId) with store inventory/stock from baseActive
  const active: any = useMemo(() => {
    if (!baseActive && !liveVariantDetail) return null;
    if (!liveVariantDetail || (baseActive?.id && liveVariantDetail.id !== baseActive.id)) {
      return baseActive;
    }

    const primaryAttr = liveVariantDetail.attributes?.[0];
    const resolvedUnit =
      primaryAttr?.display_value ||
      primaryAttr?.value ||
      baseActive?.unit ||
      liveVariantDetail.variant_name;

    return {
      ...(baseActive || {}),
      ...liveVariantDetail,
      unit: resolvedUnit,
      price: Number(liveVariantDetail.selling_price ?? baseActive?.price ?? 0),
      selling_price: Number(liveVariantDetail.selling_price ?? baseActive?.selling_price ?? 0),
      mrp: Number(liveVariantDetail.mrp ?? baseActive?.mrp ?? 0),
      stock: baseActive?.stock,
      stock_quantity: baseActive?.stock_quantity,
      isAvailable: baseActive?.isAvailable,
      is_in_stock: baseActive?.is_in_stock,
      attributes:
        liveVariantDetail.attributes && liveVariantDetail.attributes.length > 0
          ? liveVariantDetail.attributes
          : baseActive?.attributes || [],
      images:
        liveVariantDetail.images && liveVariantDetail.images.length > 0
          ? liveVariantDetail.images
          : baseActive?.images || [],
    };
  }, [baseActive, liveVariantDetail]);

  // Selected Variant / Product Pricing & Stock
  const price = Number(active?.selling_price ?? active?.price ?? effectiveProduct.price ?? 0);
  const mrp = Number(active?.mrp ?? effectiveProduct.mrp ?? price);
  const discount = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
  const isAvailabilityLoading = mounted && (storeResolutionLoading || isStoreProductFetching);
  const available = isAvailabilityLoading
    ? true
    : active
    ? active.isAvailable !== false &&
      active.is_in_stock !== false &&
      active.status !== "INACTIVE" &&
      (typeof (active.stock_quantity ?? active.stock) !== "number" ||
        Number(active.stock_quantity ?? active.stock) > 0)
    : effectiveProduct.isAvailable !== false &&
      effectiveProduct.is_in_stock !== false &&
      (typeof (effectiveProduct.stock_quantity ?? effectiveProduct.stock) !== "number" ||
        Number(effectiveProduct.stock_quantity ?? effectiveProduct.stock) > 0);
  const stock = Number(active?.stock_quantity ?? active?.stock ?? effectiveProduct.stock ?? 50);
  const maxQty = Math.max(1, Math.min(stock || 10, 10));
  const unitLabel = active?.unit || active?.variant_name || effectiveProduct.unit || "1 pack";
  const isVeg = p.is_veg ?? true;
  const eta =
    mounted && locationSelected && isServiceable && deliveryConfirmed
      ? selectedLocation?.deliveryEtaMinutes || effectiveProduct.deliveryEtaMinutes || 12
      : 0;

  // Wishlist Status
  const wished = mounted ? isWishlisted(product.id, active?.id) : false;
  const isWishPending = mounted ? isItemPending(product.id, active?.id) : false;

  // ---------------- Cart Item Resolution & Actions ----------------
  // Find current active item in cart
  const currentCartItem = useMemo(() => {
    if (!mounted) return undefined;
    return cartItems.find((item: any) => {
      if (active?.id) {
        return (
          item.variantId === active.id ||
          item.id === active.id ||
          (item.productId === product.id && item.variantId === active.id)
        );
      }
      return item.productId === product.id || item.id === product.id;
    });
  }, [cartItems, active?.id, product.id, mounted]);

  const cartQty = currentCartItem?.quantity ?? 0;

  // Canonical cart identifier for update / remove operations
  const cartItemIdentifier = useMemo(() => {
    return (
      currentCartItem?.cartItemId ||
      currentCartItem?.variantId ||
      currentCartItem?.id ||
      active?.id ||
      product.id
    );
  }, [currentCartItem, active?.id, product.id]);

  const handleAdd = () => {
    if (!available) return;
    addToCart(active ? { product, variant: active } : product, 1);
    toast.success(`${product.name} (${unitLabel}) added to cart`);
  };

  const handleIncrease = () => {
    if (cartQty >= maxQty) {
      toast.info(`Maximum ${maxQty} per order`);
      return;
    }
    const nextQty = cartQty + 1;
    if (currentCartItem) {
      updateQuantity(cartItemIdentifier, nextQty);
    } else {
      addToCart(active ? { product, variant: active } : product, 1);
    }
  };

  const handleDecrease = () => {
    const nextQty = cartQty - 1;
    if (nextQty <= 0) {
      removeItem(cartItemIdentifier);
    } else {
      updateQuantity(cartItemIdentifier, nextQty);
    }
  };

  // Helper to fetch quantity of any specific variant (for unit badges)
  const getVariantQty = useCallback(
    (vId: string): number => {
      if (!mounted) return 0;
      const match = cartItems.find(
        (item: any) =>
          item.variantId === vId ||
          item.id === vId ||
          (item.productId === product.id && item.variantId === vId)
      );
      return match?.quantity ?? 0;
    },
    [cartItems, product.id, mounted]
  );

  // ---------------- Gallery Images: strictly active variant wise ----------------
  const images: string[] = useMemo(() => {
    // 1. Get ONLY the active variant's images
    const rawOwn = active?.images?.length
      ? active.images
      : active?.image_url
      ? [active.image_url]
      : [];
    const own: string[] = (Array.isArray(rawOwn) ? rawOwn : [rawOwn])
      .map((img: any) => (typeof img === "string" ? img : img?.image_url || ""))
      .filter(Boolean);

    // If this variant has its own image(s), display ONLY this variant's images
    if (own.length > 0) {
      return Array.from(new Set(own));
    }

    // 2. Only if the variant has NO images at all, fall back to product base images
    const productBase = (product.images ?? [])
      .map((img: any) => (typeof img === "string" ? img : img?.image_url || ""))
      .filter(Boolean);

    if (productBase.length > 0) {
      return Array.from(new Set(productBase));
    }

    return product.image_url ? [product.image_url] : [];
  }, [product.images, product.image_url, active?.images, active?.image_url]);

  // Variant Switcher: updates state immediately & updates browser URL synchronously without triggering RSC flight
  const selectVariant = (id: string) => {
    setVariantId(id);
    if (typeof window !== "undefined") {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set("variantId", id);
        window.history.replaceState(window.history.state, "", url.toString());
      } catch (err) {
        console.warn("Failed to update URL search params:", err);
      }
    }
  };

  // Wishlist & Share Handlers
  const handleWishlistToggle = async () => {
    if (isWishPending) return;
    try {
      await toggleWishlist({ id: product.id, variantId: active?.id, name: product.name });
    } catch {}
  };

  const handleShare = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: product.name, url: window.location.href });
      } else if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(window.location.href);
        toast.success("Product link copied to clipboard!");
      }
    } catch {}
  };

  // Shared Cart Control element
  const cartControlNode = (
    <CartControl
      available={available}
      cartQty={cartQty}
      maxQty={maxQty}
      onAdd={handleAdd}
      onInc={handleIncrease}
      onDec={handleDecrease}
    />
  );

  return (
    <div className="min-h-screen bg-white pb-24 lg:pb-12 text-slate-900">
      <div className="mx-auto max-w-6xl">
        <div className="grid lg:grid-cols-2">
          {/* ================= LEFT COLUMN: GALLERY & SPECS ================= */}
          <section className="px-4 py-6 sm:px-8 lg:border-r lg:border-slate-200 lg:px-10">
            <div className="lg:sticky lg:top-20">
              <ProductGallery
                key={active?.id || "gallery"}
                images={images}
                productName={product.name}
                discount={discount}
                available={available}
              />

              <ProductDetailsAccordion
                product={product}
                activeVariant={active}
                unitLabel={unitLabel}
                isLoadingVariant={isVariantLoading}
              />
            </div>
          </section>

          {/* ================= RIGHT COLUMN: PRODUCT DETAILS & BUY ================= */}
          <section className="px-4 py-6 sm:px-8 lg:px-10">
            <ProductHeader
              name={effectiveProduct.name}
              categoryName={effectiveProduct.category_name}
              categorySlug={effectiveProduct.category_slug}
              brand={effectiveProduct.brand}
              isVeg={isVeg}
              deliveryEtaMinutes={eta}
              deliveryConfirmed={mounted && locationSelected && isServiceable && deliveryConfirmed}
              isWishlisted={wished}
              isWishlistPending={isWishPending}
              onToggleWishlist={handleWishlistToggle}
              onShare={handleShare}
            />

            <ProductVariantSelector
              variants={variants}
              activeVariantId={active?.id}
              onSelectVariant={selectVariant}
              getVariantQty={getVariantQty}
            />

            <ProductPriceSection
              unitLabel={unitLabel}
              price={price}
              mrp={mrp}
              discount={discount}
              cartControl={
                isAvailabilityLoading ? (
                  <div className="h-11 w-36 animate-pulse rounded-lg bg-slate-200" />
                ) : (
                  cartControlNode
                )
              }
              cartQty={cartQty}
            />

            {mounted && (!locationSelected || !isServiceable) && (
              <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
                <span className="font-medium">
                  {!locationSelected
                    ? `Showing availability from ${browsingStoreName || "default store"}. Delivery availability is not confirmed yet.`
                    : resolutionError || "Sorry, delivery is not available at this location."}
                </span>
                <button
                  type="button"
                  onClick={() => setIsLocationModalOpen(true)}
                  className="shrink-0 inline-flex items-center gap-1 font-bold text-[#0c831f] hover:underline cursor-pointer"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span>{locationSelected ? "Change" : "Select"}</span>
                </button>
              </div>
            )}

            <div className="mt-4 flex items-center gap-3">
              <button
                type="button"
                onClick={handleWishlistToggle}
                disabled={isWishPending}
                aria-pressed={wished}
                aria-label={wished ? "Remove from wishlist" : "Add to wishlist"}
                className={`inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-xs font-bold transition-all cursor-pointer active:scale-95 disabled:cursor-wait disabled:opacity-60 ${
                  wished
                    ? "border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100/70"
                    : "border-slate-200 bg-white text-slate-700 hover:border-rose-200 hover:bg-rose-50/40 hover:text-rose-600"
                }`}
              >
                {isWishPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Heart
                    className={`h-4 w-4 transition-colors ${
                      wished ? "fill-rose-500 text-rose-500" : "text-slate-500"
                    }`}
                  />
                )}
                <span>{wished ? "Wishlisted" : "Add to Wishlist"}</span>
              </button>
            </div>

            <ProductWhyShop deliveryEtaMinutes={eta} />
          </section>
        </div>

        {/* ================= RELATED PRODUCTS SHELF ================= */}
        <ProductRelatedShelf
          products={relatedProducts}
          categorySlug={product.category_slug}
        />
      </div>

      {/* ================= MOBILE BOTTOM STICKY BAR ================= */}
      <ProductMobileBar
        unitLabel={unitLabel}
        price={price}
        cartControl={cartControlNode}
      />
    </div>
  );
}

export default ProductDetailView;