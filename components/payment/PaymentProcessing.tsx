"use client";

import React from "react";
import { ShieldCheck, Lock, XCircle, Check } from "lucide-react";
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

const STAGE_ORDER: Array<{ key: PaymentStage; label: string }> = [
  { key: "initiating", label: "Prepare" },
  { key: "awaiting_gateway", label: "Pay" },
  { key: "verifying", label: "Verify" },
  { key: "completing", label: "Confirm" },
];

const STAGE_COPY: Record<PaymentStage, { title: string; subtitle: string }> = {
  initiating: {
    title: "Preparing Secure Checkout",
    subtitle: "Creating your encrypted payment session with our server...",
  },
  awaiting_gateway: {
    title: "Payment In Progress",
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
  const activeIdx = Math.max(0, STAGE_ORDER.findIndex((s) => s.key === stage));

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
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
          Payment In Progress
        </span>
        <h2 className="text-lg sm:text-xl font-bold text-[var(--text-primary)] pt-1">
          {copy.title}
        </h2>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
          {copy.subtitle}
        </p>
      </div>

      {/* Live 4-step payment progress indicator */}
      <div className="mx-auto max-w-md grid grid-cols-4 gap-2 pt-1">
        {STAGE_ORDER.map((step, idx) => {
          const isCompleted = idx < activeIdx;
          const isCurrent = idx === activeIdx;
          return (
            <div key={step.key} className="flex flex-col items-center gap-1.5">
              <div
                className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold transition-colors ${
                  isCompleted
                    ? "bg-[var(--primary)] text-white"
                    : isCurrent
                    ? "bg-emerald-100 text-emerald-700 ring-2 ring-[var(--primary)]"
                    : "bg-[var(--surface-secondary)] text-[var(--text-muted)]"
                }`}
              >
                {isCompleted ? <Check className="h-3.5 w-3.5" /> : idx + 1}
              </div>
              <span
                className={`text-[11px] font-medium ${
                  isCurrent
                    ? "font-bold text-[var(--text-primary)]"
                    : isCompleted
                    ? "text-[var(--primary)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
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
