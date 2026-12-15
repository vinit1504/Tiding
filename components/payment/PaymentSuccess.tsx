"use client";

import React from "react";
import Link from "next/link";
import { CheckCircle2, ArrowRight, Package, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";
import { formatPaymentStatusLabel } from "@/lib/utils/order-helpers";

export interface PaymentSuccessProps {
  orderId: string;
  orderNumber?: string;
  amount: number;
  paymentMethodLabel: string;
  paymentStatus?: string;
  onContinue?: () => void;
}

export function PaymentSuccess({
  orderId,
  orderNumber,
  amount,
  paymentMethodLabel,
  paymentStatus = "PAID",
  onContinue,
}: PaymentSuccessProps) {
  const statusBadge = formatPaymentStatusLabel(paymentStatus);

  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-2xl border border-emerald-200 bg-white p-6 sm:p-8 shadow-xs text-center space-y-5"
    >
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[var(--primary-light)] text-[var(--primary)] ring-8 ring-emerald-50 animate-in zoom-in-75 duration-300">
        <CheckCircle2 className="h-9 w-9 stroke-[2.2]" />
      </div>

      <div className="space-y-1.5">
        <h2 className="text-xl font-extrabold text-[var(--text-primary)]">
          Order Confirmed!
        </h2>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
          Order <span className="font-mono font-semibold text-[var(--text-primary)]">#{orderNumber || orderId.slice(0, 8)}</span> has been verified and confirmed by our store.
        </p>
      </div>

      <div className="mx-auto max-w-md rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4 grid grid-cols-3 gap-3 text-left text-xs">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
            Amount
          </p>
          <p className="font-bold text-[var(--text-primary)] tabular-nums mt-0.5">
            {formatCurrency(amount)}
          </p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
            Method
          </p>
          <p className="font-semibold text-[var(--text-primary)] truncate mt-0.5">
            {paymentMethodLabel}
          </p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
            Payment
          </p>
          <span
            className={`inline-block mt-0.5 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
              statusBadge.tone === "paid"
                ? "bg-emerald-100 text-emerald-800"
                : "bg-amber-100 text-amber-800"
            }`}
          >
            {statusBadge.label}
          </span>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
        <Link href={`/account/orders/${orderId}/track`} className="w-full sm:w-auto">
          <Button className="w-full sm:w-auto h-10 px-5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-bold gap-2 cursor-pointer">
            <MapPin className="h-4 w-4" />
            <span>Track Order</span>
          </Button>
        </Link>
        <Link href={`/account/orders/${orderId}`} className="w-full sm:w-auto">
          <Button
            variant="outline"
            className="w-full sm:w-auto h-10 px-5 rounded-xl border-[var(--border)] text-xs font-semibold text-[var(--text-primary)] gap-2 cursor-pointer"
          >
            <Package className="h-4 w-4" />
            <span>View Order Details</span>
          </Button>
        </Link>
        {onContinue && (
          <Button
            type="button"
            variant="ghost"
            onClick={onContinue}
            className="w-full sm:w-auto h-10 px-4 text-xs text-[var(--text-secondary)] gap-1 cursor-pointer"
          >
            <span>Full Summary</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>
    </div>
  );
}
