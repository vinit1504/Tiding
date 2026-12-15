"use client";

import React from "react";
import {
  CreditCard,
  Smartphone,
  Banknote,
  Building,
  Wallet,
  CheckCircle2,
  ShieldCheck,
  Lock,
} from "lucide-react";

export type CheckoutPaymentOption =
  | "upi"
  | "credit_card"
  | "debit_card"
  | "netbanking"
  | "wallet"
  | "cod";

export interface PaymentMethodMeta {
  id: CheckoutPaymentOption;
  name: string;
  description: string;
  icon: React.ElementType;
  badge?: string;
  gatewayMethod: "RAZORPAY" | "COD" | "WALLET";
  razorpayPreferredMethod?: "upi" | "card" | "netbanking" | "wallet";
}

export const ALL_PAYMENT_METHODS: PaymentMethodMeta[] = [
  {
    id: "upi",
    name: "UPI",
    description: "Google Pay, PhonePe, Paytm, BHIM via secure checkout",
    icon: Smartphone,
    badge: "Instant & Zero Fee",
    gatewayMethod: "RAZORPAY",
    razorpayPreferredMethod: "upi",
  },
  {
    id: "credit_card",
    name: "Credit Card",
    description: "Visa, Mastercard, RuPay, Amex via secure hosted gateway",
    icon: CreditCard,
    badge: "Hosted Secure",
    gatewayMethod: "RAZORPAY",
    razorpayPreferredMethod: "card",
  },
  {
    id: "debit_card",
    name: "Debit Card",
    description: "All major bank debit cards via secure hosted gateway",
    icon: CreditCard,
    gatewayMethod: "RAZORPAY",
    razorpayPreferredMethod: "card",
  },
  {
    id: "netbanking",
    name: "Net Banking",
    description: "HDFC, ICICI, SBI, Axis & 50+ Indian banks",
    icon: Building,
    gatewayMethod: "RAZORPAY",
    razorpayPreferredMethod: "netbanking",
  },
  {
    id: "wallet",
    name: "Supported Wallets",
    description: "Paytm, PhonePe Wallet, Amazon Pay, Mobikwik",
    icon: Wallet,
    gatewayMethod: "RAZORPAY",
    razorpayPreferredMethod: "wallet",
  },
  {
    id: "cod",
    name: "Cash on Delivery",
    description: "Pay cash or UPI at your doorstep when delivered",
    icon: Banknote,
    badge: "Pay on Delivery",
    gatewayMethod: "COD",
  },
];

export interface PaymentMethodsProps {
  selectedMethod: CheckoutPaymentOption;
  onSelectMethod: (method: CheckoutPaymentOption) => void;
  isCodEnabled?: boolean;
  allowedMethods?: string[];
  walletBalance?: number;
  disabled?: boolean;
}

export function PaymentMethods({
  selectedMethod,
  onSelectMethod,
  isCodEnabled = true,
  allowedMethods,
  walletBalance,
  disabled = false,
}: PaymentMethodsProps) {
  const visibleMethods = ALL_PAYMENT_METHODS.filter((method) => {
    if (method.id === "cod" && !isCodEnabled) {
      return false;
    }
    if (allowedMethods && allowedMethods.length > 0) {
      const normalized = allowedMethods.map((m) => m.toUpperCase());
      if (method.id === "cod") return normalized.includes("COD");
      if (method.gatewayMethod === "RAZORPAY") {
        return (
          normalized.includes("RAZORPAY") ||
          normalized.includes(method.id.toUpperCase())
        );
      }
    }
    return true;
  });

  return (
    <section
      aria-labelledby="payment-methods-heading"
      className="rounded-2xl border border-[var(--border)] bg-white p-4 sm:p-5 shadow-xs space-y-4"
    >
      <div className="flex items-center justify-between pb-3 border-b border-[var(--border-light)]">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary-light)] text-[var(--primary)]">
            <CreditCard className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2
              id="payment-methods-heading"
              className="text-sm sm:text-base font-bold text-[var(--text-primary)]"
            >
              Payment Method
            </h2>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Choose how you would like to pay
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--primary-light)] px-2.5 py-1 text-[11px] font-semibold text-[var(--primary)]">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>PCI-DSS Secure</span>
        </span>
      </div>

      <div
        role="radiogroup"
        aria-label="Select payment method"
        className="space-y-2.5"
      >
        {visibleMethods.map((method) => {
          const Icon = method.icon;
          const isSelected = selectedMethod === method.id;

          return (
            <button
              key={method.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={disabled}
              onClick={() => onSelectMethod(method.id)}
              className={`w-full text-left flex items-center justify-between p-3.5 rounded-xl border transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                isSelected
                  ? "border-[var(--primary)] bg-[var(--primary-light)]/45 shadow-2xs"
                  : "border-[var(--border)] bg-white hover:border-[var(--primary)]/45"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-xl transition-colors ${
                    isSelected
                      ? "bg-[var(--primary)] text-white"
                      : "bg-[var(--surface-secondary)] text-[var(--text-secondary)]"
                  }`}
                >
                  <Icon className="h-4.5 w-4.5" />
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                      {method.name}
                    </span>
                    {method.badge && (
                      <span className="rounded-md bg-[var(--primary-light)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--primary)]">
                        {method.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    {method.id === "wallet" && typeof walletBalance === "number" && walletBalance > 0
                      ? `${method.description} • Tiding Wallet: ₹${walletBalance}`
                      : method.description}
                  </p>
                </div>
              </div>

              <div
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ml-3 ${
                  isSelected
                    ? "border-[var(--primary)] bg-[var(--primary)] text-white"
                    : "border-[var(--border)] bg-white"
                }`}
              >
                {isSelected && <CheckCircle2 className="h-3.5 w-3.5" />}
              </div>
            </button>
          );
        })}
      </div>

      {/* Secure Hosted Payment Reassurance */}
      {(selectedMethod === "credit_card" ||
        selectedMethod === "debit_card" ||
        selectedMethod === "upi" ||
        selectedMethod === "netbanking" ||
        selectedMethod === "wallet") && (
        <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 px-3.5 py-2.5 flex items-start gap-2.5 text-[11px] text-emerald-900">
          <Lock className="h-3.5 w-3.5 text-[var(--primary)] shrink-0 mt-0.5" />
          <p>
            You will complete payment through our payment gateway&apos;s encrypted hosted checkout. Tiding never collects or stores your card number, CVV, or bank credentials.
          </p>
        </div>
      )}
    </section>
  );
}
