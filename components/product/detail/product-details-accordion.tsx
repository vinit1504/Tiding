"use client";

import React, { useState, useMemo } from "react";
import { ChevronDown, Loader2, Tag, CheckCircle2, Barcode, Scale, Package } from "lucide-react";
import type { Product, ProductVariantAttribute } from "@/types/product";
import { formatCurrency } from "@/lib/utils";

const GREEN = "#318616";

export interface ProductDetailsAccordionProps {
  product: Product;
  activeVariant?: any;
  unitLabel: string;
  isLoadingVariant?: boolean;
}

function formatWeight(grams?: number | null): string | null {
  if (typeof grams !== "number" || !Number.isFinite(grams) || grams <= 0) return null;
  if (grams >= 1000 && grams % 1000 === 0) {
    return `${grams / 1000} kg (${grams} g)`;
  }
  return `${grams} g`;
}

function formatFoodPreference(pref?: string): string | null {
  if (!pref) return null;
  const map: Record<string, string> = {
    VEG: "Vegetarian",
    NON_VEG: "Non-Vegetarian",
    VEGAN: "Vegan",
    EGG: "Contains Egg",
  };
  return map[pref] || pref;
}

function formatProductType(type?: string): string | null {
  if (!type) return null;
  const map: Record<string, string> = {
    PACKAGED: "Packaged",
    FRESH: "Fresh Produce",
    LOOSE: "Loose / Custom Weight",
  };
  return map[type] || type;
}

export function ProductDetailsAccordion({
  product,
  activeVariant,
  unitLabel,
  isLoadingVariant = false,
}: ProductDetailsAccordionProps) {
  const [showMore, setShowMore] = useState(false);

  const p = product as any;

  const variantAttributes: ProductVariantAttribute[] = useMemo(() => {
    const raw = activeVariant?.attributes;
    if (!Array.isArray(raw)) return [];
    return raw.filter((attr) => attr?.attribute_name && (attr?.display_value || attr?.value));
  }, [activeVariant?.attributes]);

  const specRows = useMemo(() => {
    const rows: { label: string; value: string; mono?: boolean }[] = [];

    if (product.brand) {
      rows.push({ label: "Brand", value: product.brand });
    }

    const categoryPath = [product.category_name, product.subcategory_name]
      .filter(Boolean)
      .join(" › ");
    if (categoryPath) {
      rows.push({ label: "Category", value: categoryPath });
    }

    if (activeVariant?.variant_name) {
      rows.push({ label: "Variant Name", value: activeVariant.variant_name });
    }

    if (unitLabel) {
      rows.push({ label: "Pack Size", value: unitLabel });
    }

    const weightStr = formatWeight(activeVariant?.weight_in_grams);
    if (weightStr) {
      rows.push({ label: "Net Weight", value: weightStr });
    }

    // Include every attribute returned by GET /api/v1/catalog/variants/:variantId
    for (const attr of variantAttributes) {
      const val = attr.display_value || attr.value;
      const alreadyAdded = rows.some(
        (r) => r.label.toLowerCase() === attr.attribute_name.toLowerCase() && r.value === val
      );
      if (!alreadyAdded) {
        rows.push({ label: attr.attribute_name, value: val });
      }
    }

    const sellingPrice = Number(activeVariant?.selling_price ?? activeVariant?.price ?? 0);
    const mrpPrice = Number(activeVariant?.mrp ?? 0);
    if (sellingPrice > 0) {
      rows.push({
        label: "Selling Price",
        value: formatCurrency(sellingPrice),
      });
    }
    if (mrpPrice > 0) {
      rows.push({
        label: "MRP",
        value: formatCurrency(mrpPrice),
      });
    }

    const foodPref = formatFoodPreference(p.food_preference);
    if (foodPref) {
      rows.push({ label: "Food Preference", value: foodPref });
    }

    const prodType = formatProductType(p.product_type);
    if (prodType) {
      rows.push({ label: "Product Type", value: prodType });
    }

    if (activeVariant?.sku) {
      rows.push({ label: "SKU", value: activeVariant.sku, mono: true });
    }

    if (activeVariant?.barcode) {
      rows.push({ label: "Barcode", value: activeVariant.barcode, mono: true });
    }

    if (activeVariant?.slug) {
      rows.push({ label: "Variant Slug", value: activeVariant.slug, mono: true });
    }

    if (activeVariant?.status) {
      rows.push({
        label: "Availability Status",
        value:
          activeVariant.status === "ACTIVE"
            ? "Active"
            : activeVariant.status.charAt(0) + activeVariant.status.slice(1).toLowerCase(),
      });
    }

    return rows;
  }, [
    product.brand,
    product.category_name,
    product.subcategory_name,
    activeVariant,
    unitLabel,
    variantAttributes,
    p.food_preference,
    p.product_type,
  ]);

  const tags: string[] = Array.isArray(p.tags) ? p.tags.filter(Boolean) : [];
  const weightBadge = formatWeight(activeVariant?.weight_in_grams);

  return (
    <div className="mt-8 border-t border-slate-100 pt-6">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-extrabold text-slate-900">Product Details</h2>
          {activeVariant?.is_default && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-[#318616] border border-emerald-200">
              <CheckCircle2 className="h-3 w-3" />
              Default Pack
            </span>
          )}
        </div>

        {isLoadingVariant && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#318616]" />
            Loading specs...
          </span>
        )}
      </div>

      {/* Description */}
      <div className="mt-3">
        <p className="text-sm font-bold text-slate-900">Description</p>
        <p
          className={`mt-1 text-[13px] leading-relaxed text-slate-600 whitespace-pre-line ${
            !showMore ? "line-clamp-2" : ""
          }`}
        >
          {product.description || "Fresh daily grocery sourced from verified partners."}
        </p>
      </div>

      {/* Quick Variant Highlights (always visible) */}
      {(variantAttributes.length > 0 || weightBadge || activeVariant?.sku || activeVariant?.barcode) && (
        <div className="mt-3.5 flex flex-wrap gap-2">
          {variantAttributes.map((attr, idx) => (
            <div
              key={attr.attribute_id || attr.attribute_code || idx}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs"
            >
              <Package className="h-3.5 w-3.5 text-[#318616]" />
              <span className="font-medium text-slate-500">{attr.attribute_name}:</span>
              <span className="font-bold text-slate-800">
                {attr.display_value || attr.value}
              </span>
            </div>
          ))}
          {weightBadge && (
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs">
              <Scale className="h-3.5 w-3.5 text-[#318616]" />
              <span className="font-medium text-slate-500">Weight:</span>
              <span className="font-bold text-slate-800">{weightBadge}</span>
            </div>
          )}
          {activeVariant?.barcode && (
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs">
              <Barcode className="h-3.5 w-3.5 text-slate-500" />
              <span className="font-mono font-semibold text-slate-700">
                {activeVariant.barcode}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Expanded Full Specifications Grid */}
      {showMore && (
        <div className="mt-4 space-y-4">
          {specRows.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/50">
              <div className="border-b border-slate-200/70 bg-slate-100/70 px-3.5 py-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Specifications &amp; Variant Info
                </p>
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:gap-px bg-slate-200/60">
                {specRows.map((row) => (
                  <div
                    key={`${row.label}-${row.value}`}
                    className="bg-white px-3.5 py-2.5 flex flex-col justify-center"
                  >
                    <dt className="text-[11px] font-semibold text-slate-400">
                      {row.label}
                    </dt>
                    <dd
                      className={`mt-0.5 text-[13px] font-bold text-slate-800 break-words ${
                        row.mono ? "font-mono text-xs" : ""
                      }`}
                    >
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {tags.length > 0 && (
            <div>
              <p className="text-xs font-bold text-slate-700 flex items-center gap-1.5 mb-2">
                <Tag className="h-3.5 w-3.5 text-[#318616]" />
                Product Tags
              </p>
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700"
                  >
                    {tag.charAt(0).toUpperCase() + tag.slice(1)}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {(specRows.length > 0 || tags.length > 0) && (
        <button
          type="button"
          onClick={() => setShowMore((prev) => !prev)}
          className="mt-3.5 inline-flex items-center gap-1 text-[13px] font-bold cursor-pointer transition hover:opacity-85"
          style={{ color: GREEN }}
        >
          {showMore ? "View less details" : "View more details"}
          <ChevronDown
            className={`h-4 w-4 transition-transform duration-200 ${
              showMore ? "rotate-180" : ""
            }`}
          />
        </button>
      )}
    </div>
  );
}
