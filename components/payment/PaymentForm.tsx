"use client";

import React from "react";
import { ShieldCheck, Lock } from "lucide-react";
import {
  ALL_PAYMENT_METHODS,
  CheckoutPaymentOption,
  PaymentMethods,
} from "@/components/checkout/PaymentMethods";
import { PaymentProcessing, PaymentStage } from "./PaymentProcessing";
import { PaymentFailed } from "./PaymentFailed";
import { PaymentSuccess } from "./PaymentSuccess";
import { formatCurrency } from "@/lib/utils";

export type PaymentFlowState = "idle" | "processing" | "failed" | "success";

export interface PaymentFormProps {
  selectedMethod: CheckoutPaymentOption;
  onSelectMethod: (method: CheckoutPaymentOption) => void;
  totalAmount: number;
  flowState: PaymentFlowState;
  processingStage?: PaymentStage;
  errorMessage?: string | null;
  isCodEnabled?: boolean;
  allowedMethods?: string[];
  walletBalance?: number;
  canCancel?: boolean;
  retryLabel?: string;
  onRetry: () => void;
  onChangeMethodAfterFailure: () => void;
  onCancelPayment?: () => void;
  successOrder?: {
    orderId: string;
    orderNumber?: string;
    paymentStatus?: string;
  } | null;
}

export function getPaymentOptionLabel(method: CheckoutPaymentOption): string {
  return (
    ALL_PAYMENT_METHODS.find((m) => m.id === method)?.name || "Online Payment"
  );
}

export function PaymentForm({
  selectedMethod,
  onSelectMethod,
  totalAmount,
  flowState,
  processingStage = "initiating",
  errorMessage,
  isCodEnabled = true,
  allowedMethods,
  walletBalance,
  canCancel = false,
  retryLabel,
  onRetry,
  onChangeMethodAfterFailure,
  onCancelPayment,
  successOrder,
}: PaymentFormProps) {
  const methodLabel = getPaymentOptionLabel(selectedMethod);

  if (flowState === "processing") {
    return (
      <PaymentProcessing
        amount={totalAmount}
        paymentMethodLabel={methodLabel}
        stage={processingStage}
        canCancel={canCancel}
        onCancel={onCancelPayment}
      />
    );
  }

  if (flowState === "failed") {
    return (
      <PaymentFailed
        amount={totalAmount}
        paymentMethodLabel={methodLabel}
        errorMessage={
          errorMessage || "Payment could not be verified. Please try again."
        }
        onRetry={onRetry}
        retryLabel={retryLabel}
        onChangeMethod={onChangeMethodAfterFailure}
        onCancelPayment={onCancelPayment}
        canCancel={canCancel}
      />
    );
  }

  if (flowState === "success" && successOrder) {
    return (
      <PaymentSuccess
        orderId={successOrder.orderId}
        orderNumber={successOrder.orderNumber}
        amount={totalAmount}
        paymentMethodLabel={methodLabel}
        paymentStatus={successOrder.paymentStatus}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Payable Summary Strip */}
      <div className="rounded-2xl border border-[var(--border)] bg-white p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary-light)] text-[var(--primary)]">
            <Lock className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Total Payable Amount
            </p>
            <p className="text-base sm:text-lg font-extrabold text-[var(--text-primary)] tabular-nums">
              {formatCurrency(totalAmount)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-xl bg-[var(--surface-secondary)] px-3 py-1.5 text-xs">
          <ShieldCheck className="h-4 w-4 text-[var(--primary)]" />
          <span className="text-[var(--text-secondary)]">Selected:</span>
          <span className="font-bold text-[var(--text-primary)]">
            {methodLabel}
          </span>
        </div>
      </div>

      {/* Selectable Payment Methods */}
      <PaymentMethods
        selectedMethod={selectedMethod}
        onSelectMethod={onSelectMethod}
        isCodEnabled={isCodEnabled}
        allowedMethods={allowedMethods}
        walletBalance={walletBalance}
      />
    </div>
  );
}
