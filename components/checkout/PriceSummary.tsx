"use client";

import React from "react";
import { ArrowRight, Lock, Loader2, Sparkles, ShieldCheck, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";
import { BillBreakdown } from "@/types/cart";

export interface PriceSummaryProps {
  bill: BillBreakdown;
  itemCount: number;
  ctaLabel: string;
  onCtaClick: () => void;
  isLoading?: boolean;
  disabled?: boolean;
  showCtaOnDesktop?: boolean;
  serverBill?: {
    subtotal?: number;
    discount_total?: number;
    shipping_total?: number;
    handling_fee?: number;
    tax_total?: number;
    grand_total?: number;
    coupon_code?: string | null;
  } | null;
}

export function PriceSummary({
  bill,
  itemCount,
  ctaLabel,
  onCtaClick,
  isLoading = false,
  disabled = false,
  showCtaOnDesktop = true,
  serverBill,
}: PriceSummaryProps) {
  const mrpTotal = bill.mrpTotal || bill.itemTotal;
  const itemSellingTotal =
    serverBill?.subtotal !== undefined ? Number(serverBill.subtotal) : bill.itemTotal;

  // Product discount = MRP - selling price (if MRP is tracked)
  const productDiscount = Math.max(0, mrpTotal - bill.itemTotal);
  const couponDiscount =
    serverBill?.discount_total !== undefined && Number(serverBill.discount_total) > 0
      ? Number(serverBill.discount_total)
      : bill.couponDiscount || 0;
  const couponCode = serverBill?.coupon_code || bill.couponCode;

  const deliveryFee =
    serverBill?.shipping_total !== undefined
      ? Number(serverBill.shipping_total)
      : bill.deliveryFee;

  const handlingFee =
    serverBill?.handling_fee !== undefined
      ? Number(serverBill.handling_fee)
      : bill.handlingFee || 0;

  const taxTotal =
    serverBill?.tax_total !== undefined
      ? Number(serverBill.tax_total)
      : bill.taxTotal || 0;

  const grandTotal =
    serverBill?.grand_total !== undefined
      ? Number(serverBill.grand_total)
      : bill.grandTotal;

  const totalSavings = productDiscount + couponDiscount;

  return (
    <aside
      aria-label="Order price summary"
      className="rounded-2xl border border-[var(--border)] bg-white p-5 shadow-xs space-y-4"
    >
      <div className="flex items-center justify-between pb-3 border-b border-[var(--border-light)]">
        <h2 className="text-base font-bold text-[var(--text-primary)]">
          Price Breakdown
        </h2>
        <span className="text-xs font-medium text-[var(--text-secondary)]">
          {itemCount} {itemCount === 1 ? "item" : "items"}
        </span>
      </div>

      <dl className="space-y-2.5 text-xs">
        <div className="flex items-center justify-between text-[var(--text-secondary)]">
          <dt>Subtotal {productDiscount > 0 ? "(MRP)" : ""}</dt>
          <dd className="font-medium text-[var(--text-primary)] tabular-nums">
            {formatCurrency(productDiscount > 0 ? mrpTotal : itemSellingTotal)}
          </dd>
        </div>

        {productDiscount > 0 && (
          <div className="flex items-center justify-between text-[var(--primary)]">
            <dt>Product discount</dt>
            <dd className="font-semibold tabular-nums">
              -{formatCurrency(productDiscount)}
            </dd>
          </div>
        )}

        {couponDiscount > 0 && (
          <div className="flex items-center justify-between text-[var(--primary)]">
            <dt>
              Coupon discount{couponCode ? ` (${couponCode})` : ""}
            </dt>
            <dd className="font-semibold tabular-nums">
              -{formatCurrency(couponDiscount)}
            </dd>
          </div>
        )}

        <div className="flex items-center justify-between text-[var(--text-secondary)]">
          <dt>Delivery charges</dt>
          <dd className="tabular-nums">
            {deliveryFee === 0 ? (
              <span className="font-bold text-[var(--primary)]">FREE</span>
            ) : (
              <span className="font-medium text-[var(--text-primary)]">
                {formatCurrency(deliveryFee)}
              </span>
            )}
          </dd>
        </div>

        {handlingFee > 0 && (
          <div className="flex items-center justify-between text-[var(--text-secondary)]">
            <dt className="inline-flex items-center gap-1">
              <span>Handling charges</span>
              <span title="Packaging and dark-store handling fee" className="text-[var(--text-muted)]">
                <Info className="h-3 w-3" />
              </span>
            </dt>
            <dd className="font-medium text-[var(--text-primary)] tabular-nums">
              {formatCurrency(handlingFee)}
            </dd>
          </div>
        )}

        <div className="flex items-center justify-between text-[var(--text-secondary)]">
          <dt>Taxes &amp; GST</dt>
          <dd className="font-medium text-[var(--text-primary)] tabular-nums">
            {taxTotal > 0 ? formatCurrency(taxTotal) : "Included"}
          </dd>
        </div>

        <div className="pt-3 border-t border-dashed border-[var(--border)] flex items-baseline justify-between">
          <div>
            <dt className="text-sm font-bold text-[var(--text-primary)]">
              Final Payable Amount
            </dt>
            <p className="text-[11px] text-[var(--text-muted)]">
              Inclusive of all applicable taxes
            </p>
          </div>
          <dd className="text-lg font-extrabold text-[var(--text-primary)] tabular-nums">
            {formatCurrency(grandTotal)}
          </dd>
        </div>
      </dl>

      {totalSavings > 0 && (
        <div className="rounded-xl bg-[var(--primary-light)] border border-[var(--primary)]/25 p-2.5 flex items-center justify-center gap-1.5 text-xs font-semibold text-[var(--primary)]">
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span>You save {formatCurrency(totalSavings)} on this order</span>
        </div>
      )}

      {showCtaOnDesktop && (
        <div className="hidden lg:block pt-1">
          <Button
            type="button"
            onClick={onCtaClick}
            disabled={disabled || isLoading || itemCount === 0}
            className="w-full h-11 px-5 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{ctaLabel}</span>
              </>
            ) : (
              <>
                <span>{ctaLabel}</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </div>
      )}

      <div className="space-y-1.5 pt-1 text-center">
        <div className="flex items-center justify-center gap-1.5 text-[11px] text-[var(--text-muted)]">
          <Lock className="h-3.5 w-3.5 text-[var(--primary)]" />
          <span>Safe &amp; Encrypted Checkout</span>
        </div>
        <p className="text-[10px] text-[var(--text-muted)] flex items-center justify-center gap-1">
          <ShieldCheck className="h-3 w-3 text-[var(--primary)]" />
          <span>Zero raw card data stored on our servers</span>
        </p>
      </div>
    </aside>
  );
}

export interface MobileStickyCheckoutBarProps {
  grandTotal: number;
  ctaLabel: string;
  onCtaClick: () => void;
  isLoading?: boolean;
  disabled?: boolean;
}

export function MobileStickyCheckoutBar({
  grandTotal,
  ctaLabel,
  onCtaClick,
  isLoading = false,
  disabled = false,
}: MobileStickyCheckoutBarProps) {
  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-40 lg:hidden border-t border-[var(--border)] bg-white/95 backdrop-blur-md px-4 py-3 shadow-[0_-6px_24px_rgba(16,37,26,0.08)]"
      style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
    >
      <div className="mx-auto max-w-2xl flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)]">
            Total Payable
          </p>
          <p className="text-base font-extrabold text-[var(--text-primary)] tabular-nums">
            {formatCurrency(grandTotal)}
          </p>
        </div>

        <Button
          type="button"
          onClick={onCtaClick}
          disabled={disabled || isLoading}
          className="h-11 px-5 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs sm:text-sm font-bold rounded-xl flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-60 shrink-0"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{ctaLabel}</span>
            </>
          ) : (
            <>
              <span>{ctaLabel}</span>
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
