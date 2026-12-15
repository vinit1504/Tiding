"use client";

import React, { useState } from "react";
import {
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  Tag,
  X,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { SafeImage } from "@/components/ui/safe-image";
import { CartItem } from "@/types/cart";
import { AppliedCouponState } from "@/stores";
import { formatCurrency } from "@/lib/utils";
import { couponCodeSchema } from "@/lib/validators";

export interface CheckoutItemsProps {
  items: CartItem[];
  onUpdateQuantity?: (identifier: string, qty: number) => void;
  onRemoveItem?: (identifier: string) => void;
  appliedCoupon?: AppliedCouponState | null;
  onApplyCoupon?: (code: string) => Promise<void>;
  onRemoveCoupon?: () => Promise<void>;
  editable?: boolean;
}

export function CheckoutItems({
  items,
  onUpdateQuantity,
  onRemoveItem,
  appliedCoupon,
  onApplyCoupon,
  onRemoveCoupon,
  editable = true,
}: CheckoutItemsProps) {
  const [couponInput, setCouponInput] = useState("");
  const [couponError, setCouponError] = useState<string | null>(null);
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);

  const totalUnits = items.reduce((sum, it) => sum + (it.quantity || 1), 0);

  const handleApplyCouponSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onApplyCoupon) return;

    const parsed = couponCodeSchema.safeParse(couponInput);
    if (!parsed.success) {
      setCouponError(parsed.error.issues[0]?.message || "Invalid coupon code");
      return;
    }

    setCouponError(null);
    setIsApplyingCoupon(true);
    try {
      await onApplyCoupon(parsed.data.toUpperCase());
      setCouponInput("");
    } catch (err: any) {
      setCouponError(err?.message || "Unable to apply coupon");
    } finally {
      setIsApplyingCoupon(false);
    }
  };

  const handleRemoveCouponClick = async () => {
    if (!onRemoveCoupon) return;
    setIsApplyingCoupon(true);
    setCouponError(null);
    try {
      await onRemoveCoupon();
    } finally {
      setIsApplyingCoupon(false);
    }
  };

  return (
    <section
      aria-labelledby="checkout-items-heading"
      className="rounded-2xl border border-[var(--border)] bg-white p-4 sm:p-5 shadow-xs space-y-4"
    >
      <div className="flex items-center justify-between pb-3 border-b border-[var(--border-light)]">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary-light)] text-[var(--primary)]">
            <ShoppingBag className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2
              id="checkout-items-heading"
              className="text-sm sm:text-base font-bold text-[var(--text-primary)]"
            >
              Order Items
            </h2>
            <p className="text-[11px] text-[var(--text-secondary)]">
              {items.length} {items.length === 1 ? "product" : "products"} ({totalUnits}{" "}
              {totalUnits === 1 ? "unit" : "units"})
            </p>
          </div>
        </div>
      </div>

      {/* Items List */}
      <ul className="divide-y divide-[var(--border-light)]">
        {items.map((item) => {
          const identifier =
            item.cartItemId || item.variantId || item.productId || item.id;
          const unitPrice = Number(item.price || 0);
          const mrp = Number(item.mrp || 0);
          const hasDiscount = mrp > unitPrice;
          const lineTotal = unitPrice * item.quantity;

          return (
            <li
              key={identifier}
              className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="relative h-15 w-15 sm:h-16 sm:w-16 shrink-0 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-1.5 flex items-center justify-center overflow-hidden">
                  <SafeImage
                    src={item.image_url}
                    alt={item.name}
                    width={56}
                    height={56}
                    className="h-full w-full object-contain"
                  />
                </div>

                <div className="min-w-0 space-y-0.5">
                  <h3 className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] line-clamp-2">
                    {item.name}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    {item.unit && (
                      <span className="rounded-md bg-[var(--surface-secondary)] px-1.5 py-0.5 text-[var(--text-secondary)]">
                        {item.unit}
                      </span>
                    )}
                    <span className="font-semibold text-[var(--text-primary)]">
                      {formatCurrency(unitPrice)}
                    </span>
                    {hasDiscount && (
                      <span className="line-through text-[var(--text-muted)]">
                        {formatCurrency(mrp)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                {editable && onUpdateQuantity && onRemoveItem ? (
                  <div className="flex items-center rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-0.5">
                    {item.quantity <= 1 ? (
                      <button
                        type="button"
                        onClick={() => onRemoveItem(identifier)}
                        className="flex h-7.5 w-7.5 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(identifier, item.quantity - 1)}
                        className="flex h-7.5 w-7.5 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-white transition-colors cursor-pointer"
                        aria-label={`Decrease quantity of ${item.name}`}
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <span className="w-8 text-center text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateQuantity(identifier, item.quantity + 1)}
                      className="flex h-7.5 w-7.5 items-center justify-center rounded-lg text-[var(--primary)] hover:bg-white transition-colors cursor-pointer"
                      aria-label={`Increase quantity of ${item.name}`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <span className="text-xs text-[var(--text-secondary)] font-medium">
                    Qty: {item.quantity}
                  </span>
                )}

                <div className="text-right min-w-[68px]">
                  <p className="text-xs sm:text-sm font-bold text-[var(--text-primary)] tabular-nums">
                    {formatCurrency(lineTotal)}
                  </p>
                  {hasDiscount && (
                    <p className="text-[10px] text-[var(--primary)] font-medium">
                      Save {formatCurrency((mrp - unitPrice) * item.quantity)}
                    </p>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {/* Coupon Section */}
      {(onApplyCoupon || appliedCoupon) && (
        <div className="pt-3 border-t border-[var(--border-light)] space-y-2">
          {appliedCoupon ? (
            <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-[var(--primary-light)]/70 px-3.5 py-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="h-4 w-4 text-[var(--primary)] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                    Coupon <span className="font-mono">{appliedCoupon.code}</span> applied
                  </p>
                  <p className="text-[11px] text-[var(--primary)] font-medium">
                    You save {formatCurrency(appliedCoupon.discount)} on this order
                  </p>
                </div>
              </div>
              {onRemoveCoupon && (
                <button
                  type="button"
                  onClick={handleRemoveCouponClick}
                  disabled={isApplyingCoupon}
                  aria-label="Remove coupon"
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer disabled:opacity-50"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Remove</span>
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={handleApplyCouponSubmit} className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => {
                    setCouponInput(e.target.value.toUpperCase());
                    if (couponError) setCouponError(null);
                  }}
                  placeholder="Have a promo code? Enter here"
                  aria-label="Coupon code"
                  className="w-full h-9.5 pl-9 pr-3 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] text-xs font-mono uppercase text-[var(--text-primary)] placeholder:normal-case placeholder:font-sans placeholder:text-[var(--text-muted)] focus:bg-white focus:border-[var(--primary)]"
                />
              </div>
              <button
                type="submit"
                disabled={isApplyingCoupon || !couponInput.trim()}
                className="h-9.5 px-4 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
              >
                {isApplyingCoupon && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Apply</span>
              </button>
            </form>
          )}
          {couponError && (
            <p role="alert" className="text-[11px] text-rose-600 font-medium">
              {couponError}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
