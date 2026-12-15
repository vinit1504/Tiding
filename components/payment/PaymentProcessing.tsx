"use client";

import React from "react";
import { ShieldCheck, Lock, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DualRingLoader } from "@/components/ui/dual-ring-loader";
import { formatCurrency } from "@/lib/utils";

export type PaymentStage =
  | "initiating"
  | "awaiting_gateway"
  | "verifying"
  | "completing";

export interface PaymentProcessingProps {
  amount: number;
  paymentMethodLabel: string;
  stage?: PaymentStage;
  canCancel?: boolean;
  onCancel?: () => void;
}

const STAGE_COPY: Record<PaymentStage, { title: string; subtitle: string }> = {
  initiating: {
    title: "Preparing Secure Checkout",
    subtitle: "Creating your encrypted payment session with our server...",
  },
  awaiting_gateway: {
    title: "Complete Your Payment",
    subtitle: "Please complete the transaction in the secure payment window.",
  },
  verifying: {
    title: "Verifying Payment Signature",
    subtitle: "Confirming payment authenticity directly with our backend...",
  },
  completing: {
    title: "Confirming Your Order",
    subtitle: "Locking inventory and generating your order receipt...",
  },
};

export function PaymentProcessing({
  amount,
  paymentMethodLabel,
  stage = "initiating",
  canCancel = false,
  onCancel,
}: PaymentProcessingProps) {
  const copy = STAGE_COPY[stage];

  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-2xl border border-[var(--border)] bg-white p-6 sm:p-8 shadow-xs text-center space-y-6"
    >
      <div className="flex justify-center pt-2">
        <DualRingLoader size="lg" />
      </div>

      <div className="space-y-1.5 max-w-md mx-auto">
        <h2 className="text-lg sm:text-xl font-bold text-[var(--text-primary)]">
          {copy.title}
        </h2>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
          {copy.subtitle}
        </p>
      </div>

      <div className="mx-auto max-w-sm rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4 flex items-center justify-between text-xs">
        <div className="text-left">
          <p className="text-[var(--text-muted)]">Payment Method</p>
          <p className="font-semibold text-[var(--text-primary)] mt-0.5">
            {paymentMethodLabel}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[var(--text-muted)]">Payable Amount</p>
          <p className="text-sm font-extrabold text-[var(--primary)] tabular-nums mt-0.5">
            {formatCurrency(amount)}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-center gap-2 text-[11px] text-[var(--text-muted)]">
        <Lock className="h-3.5 w-3.5 text-[var(--primary)]" />
        <span>Do not close or refresh this window</span>
        <ShieldCheck className="h-3.5 w-3.5 text-[var(--primary)]" />
      </div>

      {canCancel && onCancel && (
        <div className="pt-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onCancel}
            className="h-9 px-4 rounded-xl border-[var(--border)] text-xs font-semibold text-rose-600 hover:bg-rose-50 hover:border-rose-200 gap-1.5 cursor-pointer"
          >
            <XCircle className="h-3.5 w-3.5" />
            <span>Cancel Payment</span>
          </Button>
        </div>
      )}
    </div>
  );
}
