"use client";

import React from "react";
import { Receipt, CreditCard, Sparkles } from "lucide-react";
import { BackendOrder } from "@/types/order";
import { SafeImage } from "@/components/ui/safe-image";
import { formatCurrency } from "@/lib/utils";
import {
  extractOrderFinancials,
  formatPaymentMethodLabel,
  formatPaymentStatusLabel,
} from "@/lib/utils/order-helpers";

export interface OrderSummaryProps {
  order: BackendOrder;
  showItems?: boolean;
  compact?: boolean;
}

const FALLBACK_IMAGE =
  "https://res.cloudinary.com/dktxfhq00/image/upload/v1790058895/tiding/avatars/xub5yhdvvd46adh8uoiv.png";

export function OrderSummary({
  order,
  showItems = true,
  compact = false,
}: OrderSummaryProps) {
  const financials = extractOrderFinancials(order);
  const paymentMethodLabel = formatPaymentMethodLabel(
    order.paymentMethod || order.payment_method
  );
  const paymentStatus = formatPaymentStatusLabel(
    order.paymentStatus || order.payment_status
  );
  const totalSavings =
    financials.discountTotal +
    (financials.couponDiscount > 0 && financials.discountTotal === 0
      ? financials.couponDiscount
      : 0);

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-white p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-[var(--border-light)]">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--primary-light)] text-[var(--primary)]">
            <Receipt className="h-4 w-4" />
          </div>
          <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
            Order Summary
          </h3>
        </div>

        <span
          className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
            paymentStatus.tone === "paid"
              ? "bg-emerald-100 text-emerald-800"
              : paymentStatus.tone === "failed"
              ? "bg-rose-100 text-rose-800"
              : paymentStatus.tone === "refunded"
              ? "bg-sky-100 text-sky-800"
              : "bg-amber-100 text-amber-800"
          }`}
        >
          {paymentStatus.label}
        </span>
      </div>

      {/* Items List */}
      {showItems && order.items && order.items.length > 0 && (
        <ul
          className={`divide-y divide-[var(--border-light)] ${
            compact ? "max-h-56 overflow-y-auto pr-1" : ""
          }`}
        >
          {order.items.map((item, idx) => {
            const name =
              item.productName ||
              item.product_name ||
              item.name ||
              `Item #${idx + 1}`;
            const qty = Number(item.quantity || item.qty || 1);
            const unitPrice = Number(
              item.unitPrice ?? item.unit_price ?? item.price ?? 0
            );
            const lineTotal = Number(
              item.totalPrice ?? item.total_price ?? unitPrice * qty
            );
            const img =
              item.imageUrl ||
              item.image_url ||
              item.thumbnail_url ||
              item.image ||
              FALLBACK_IMAGE;

            return (
              <li
                key={item.id || item.variantId || item.productId || idx}
                className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-11 w-11 shrink-0 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-1 flex items-center justify-center overflow-hidden">
                    <SafeImage
                      src={img}
                      alt={name}
                      width={40}
                      height={40}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                      {name}
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      {item.unit ? `${item.unit} • ` : ""}
                      {formatCurrency(unitPrice || (qty > 0 ? lineTotal / qty : 0))} ×{" "}
                      {qty}
                    </p>
                  </div>
                </div>

                <span className="text-xs font-bold text-[var(--text-primary)] tabular-nums shrink-0">
                  {formatCurrency(lineTotal)}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {/* Financial Breakdown */}
      <dl className="space-y-2 pt-3 border-t border-[var(--border-light)] text-xs">
        <div className="flex justify-between text-[var(--text-secondary)]">
          <dt>Subtotal</dt>
          <dd className="font-medium text-[var(--text-primary)] tabular-nums">
            {formatCurrency(financials.subtotal)}
          </dd>
        </div>

        {totalSavings > 0 && (
          <div className="flex justify-between text-[var(--primary)]">
            <dt>
              Discount{financials.couponCode ? ` (${financials.couponCode})` : ""}
            </dt>
            <dd className="font-semibold tabular-nums">
              -{formatCurrency(totalSavings)}
            </dd>
          </div>
        )}

        <div className="flex justify-between text-[var(--text-secondary)]">
          <dt>Delivery charges</dt>
          <dd className="tabular-nums">
            {financials.shippingTotal === 0 ? (
              <span className="font-bold text-[var(--primary)]">FREE</span>
            ) : (
              <span className="font-medium text-[var(--text-primary)]">
                {formatCurrency(financials.shippingTotal)}
              </span>
            )}
          </dd>
        </div>

        {financials.handlingFee > 0 && (
          <div className="flex justify-between text-[var(--text-secondary)]">
            <dt>Handling charges</dt>
            <dd className="font-medium text-[var(--text-primary)] tabular-nums">
              {formatCurrency(financials.handlingFee)}
            </dd>
          </div>
        )}

        <div className="flex justify-between text-[var(--text-secondary)]">
          <dt>Taxes &amp; GST</dt>
          <dd className="font-medium text-[var(--text-primary)] tabular-nums">
            {financials.taxTotal > 0 ? formatCurrency(financials.taxTotal) : "Included"}
          </dd>
        </div>

        <div className="pt-3 border-t border-dashed border-[var(--border)] flex items-baseline justify-between">
          <div>
            <dt className="text-sm font-bold text-[var(--text-primary)]">
              Final Amount
            </dt>
            <p className="text-[11px] text-[var(--text-muted)] flex items-center gap-1 mt-0.5">
              <CreditCard className="h-3 w-3" />
              <span>{paymentMethodLabel}</span>
            </p>
          </div>
          <dd className="text-lg font-extrabold text-[var(--text-primary)] tabular-nums">
            {formatCurrency(financials.grandTotal)}
          </dd>
        </div>
      </dl>

      {totalSavings > 0 && (
        <div className="rounded-xl bg-[var(--primary-light)] border border-[var(--primary)]/20 px-3 py-2 flex items-center justify-center gap-1.5 text-xs font-semibold text-[var(--primary)]">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Saved {formatCurrency(totalSavings)} on this order</span>
        </div>
      )}
    </div>
  );
}
