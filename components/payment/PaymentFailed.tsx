"use client";

import React from "react";
import { AlertTriangle, RotateCcw, CreditCard, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";

export interface PaymentFailedProps {
  amount: number;
  paymentMethodLabel: string;
  errorMessage: string;
  onRetry: () => void;
  retryLabel?: string;
  onChangeMethod?: () => void;
  onCancelPayment?: () => void;
  canCancel?: boolean;
  isRetrying?: boolean;
}

export function PaymentFailed({
  amount,
  paymentMethodLabel,
  errorMessage,
  onRetry,
  retryLabel = "Retry Payment",
  onChangeMethod,
  onCancelPayment,
  canCancel = false,
  isRetrying = false,
}: PaymentFailedProps) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-rose-200 bg-white p-6 sm:p-8 shadow-xs text-center space-y-5"
    >
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-rose-50 text-rose-600 ring-8 ring-rose-50/70">
        <AlertTriangle className="h-8 w-8" />
      </div>

      <div className="space-y-1.5 max-w-md mx-auto">
        <h2 className="text-lg sm:text-xl font-bold text-[var(--text-primary)]">
          Payment Could Not Be Completed
        </h2>
        <p className="text-xs sm:text-sm text-rose-700 bg-rose-50 border border-rose-100 rounded-xl px-3.5 py-2.5">
          {errorMessage || "Your payment was declined or cancelled. No order has been placed."}
        </p>
      </div>

      <div className="mx-auto max-w-sm rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 flex items-center justify-between text-xs">
        <span className="text-[var(--text-secondary)]">
          {paymentMethodLabel}
        </span>
        <span className="font-bold text-[var(--text-primary)] tabular-nums">
          {formatCurrency(amount)}
        </span>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
        <Button
          type="button"
          onClick={onRetry}
          disabled={isRetrying}
          className="w-full sm:w-auto h-10 px-5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-bold gap-2 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{retryLabel}</span>
        </Button>

        {onChangeMethod && (
          <Button
            type="button"
            variant="outline"
            onClick={onChangeMethod}
            className="w-full sm:w-auto h-10 px-4 rounded-xl border-[var(--border)] text-xs font-semibold text-[var(--text-primary)] gap-1.5 cursor-pointer"
          >
            <CreditCard className="h-3.5 w-3.5" />
            <span>Change Payment Method</span>
          </Button>
        )}

        {canCancel && onCancelPayment && (
          <Button
            type="button"
            variant="ghost"
            onClick={onCancelPayment}
            className="w-full sm:w-auto h-10 px-4 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 gap-1.5 cursor-pointer"
          >
            <XCircle className="h-3.5 w-3.5" />
            <span>Cancel Checkout</span>
          </Button>
        )}
      </div>
    </div>
  );
}
