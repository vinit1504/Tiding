"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Copy,
  Check,
  Clock,
  MapPin,
  CreditCard,
  Package,
  Navigation,
  Home,
  Receipt,
  CalendarClock,
  Sparkles,
} from "lucide-react";
import { CartItem } from "@/types/cart";
import { Button } from "@/components/ui/button";
import { SafeImage } from "@/components/ui/safe-image";
import { OrderInvoiceButton } from "./success/order-invoice-button";
import { formatCurrency } from "@/lib/utils";
import {
  formatPaymentMethodLabel,
  formatPaymentStatusLabel,
} from "@/lib/utils/order-helpers";
import { toast } from "sonner";

export interface PlacedOrderDetails {
  orderId: string;
  orderNumber: string;
  paymentMethod: string;
  paymentStatus?: string;
  totalAmount: number;
  items: CartItem[];
  placedAt: string;
  placedAtIso?: string;
  etaMinutes: number;
  estimatedDeliveryAt?: string | null;
  address?: string;
  recipientName?: string;
  phone?: string;
  instruction?: string;
  slot?: string;
  bill?: any;
  status?: string;
  userCoordinates?: { latitude: number; longitude: number };
  storeCoordinates?: { latitude: number; longitude: number };
  storeName?: string;
  rider?: {
    name: string;
    rating?: number;
    vehicle?: string;
    phone?: string;
  } | null;
}

interface OrderSuccessViewProps {
  order: PlacedOrderDetails;
  onStartNewOrder?: () => void;
}

export function OrderSuccessView({ order, onStartNewOrder }: OrderSuccessViewProps) {
  const [copiedId, setCopiedId] = useState(false);

  const displayOrderNumber = order.orderNumber || order.orderId;
  const paymentBadge = formatPaymentStatusLabel(order.paymentStatus);
  const paymentMethodLabel = formatPaymentMethodLabel(order.paymentMethod);

  const totalUnits = order.items.reduce((sum, it) => sum + (it.quantity || 1), 0);
  const subtotal = Number(order.bill?.itemTotal ?? order.bill?.subtotal ?? order.totalAmount);
  const mrpTotal = Number(order.bill?.mrpTotal ?? subtotal);
  const productDiscount = Math.max(0, mrpTotal - subtotal);
  const couponDiscount = Number(order.bill?.couponDiscount ?? 0);
  const deliveryFee = Number(order.bill?.deliveryFee ?? order.bill?.shippingTotal ?? 0);
  const handlingFee = Number(order.bill?.handlingFee ?? 0);
  const taxTotal = Number(order.bill?.taxTotal ?? 0);
  const totalSavings = productDiscount + couponDiscount;

  const formattedOrderDate = order.placedAtIso
    ? new Date(order.placedAtIso).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
    : order.placedAt;

  const estimatedDeliveryDisplay = order.estimatedDeliveryAt
    ? new Date(order.estimatedDeliveryAt).toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
    : order.etaMinutes > 0
    ? `${order.etaMinutes}–${order.etaMinutes + 5} mins`
    : "Express Delivery";

  const handleCopyOrderId = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(displayOrderNumber);
      setCopiedId(true);
      toast.success("Order ID copied!");
      setTimeout(() => setCopiedId(false), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--background)] py-6 sm:py-10 pb-16">
      <div className="container mx-auto max-w-4xl px-4 space-y-6">
        {/* Hero Confirmation Card */}
        <section
          aria-label="Order confirmation"
          className="relative overflow-hidden rounded-3xl border border-emerald-200/80 bg-white p-6 sm:p-8 shadow-xs text-center space-y-5"
        >
          {/* Decorative subtle top stripe */}
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#18A818] via-[#78D808] to-[#18A818]" />

          {/* Success Animation */}
          <div className="relative mx-auto flex h-20 w-20 items-center justify-center">
            <span className="absolute inset-0 rounded-full bg-[#18A818]/15 animate-ping motion-reduce:animate-none" />
            <div className="relative flex h-18 w-18 items-center justify-center rounded-full bg-[var(--primary-light)] text-[var(--primary)] border-2 border-[var(--primary)] shadow-sm animate-in zoom-in-75 duration-300">
              <CheckCircle2 className="h-10 w-10 stroke-[2.2]" />
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--primary-light)] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--primary)]">
              <Sparkles className="h-3 w-3" />
              Order Confirmed
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] tracking-tight">
              Thank you for shopping with Tiding!
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-lg mx-auto">
              Your order has been received and sent to{" "}
              <span className="font-semibold text-[var(--text-primary)]">
                {order.storeName || "your nearest Tiding dark store"}
              </span>{" "}
              for preparation.
            </p>
          </div>

          {/* Copyable Order ID Pill */}
          <div className="flex justify-center">
            <button
              type="button"
              onClick={handleCopyOrderId}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-2 text-xs sm:text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
              title="Copy Order ID"
            >
              <span className="text-[var(--text-secondary)]">Order ID:</span>
              <span className="font-mono font-bold">#{displayOrderNumber}</span>
              {copiedId ? (
                <Check className="h-3.5 w-3.5 text-[var(--primary)]" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              )}
            </button>
          </div>

          {/* Primary Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
            <Link
              href={`/account/orders/${order.orderId}/track`}
              className="w-full sm:w-auto"
            >
              <Button className="w-full sm:w-auto h-11 px-6 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs sm:text-sm font-bold gap-2 shadow-sm cursor-pointer">
                <Navigation className="h-4 w-4" />
                <span>Track Order</span>
              </Button>
            </Link>

            <Link
              href={`/account/orders/${order.orderId}`}
              className="w-full sm:w-auto"
            >
              <Button
                variant="outline"
                className="w-full sm:w-auto h-11 px-5 rounded-xl border-[var(--border)] bg-white hover:bg-[var(--surface-secondary)] text-[var(--text-primary)] text-xs sm:text-sm font-semibold gap-2 cursor-pointer"
              >
                <Package className="h-4 w-4 text-[var(--primary)]" />
                <span>View Order Details</span>
              </Button>
            </Link>

            <Link
              href="/"
              onClick={() => onStartNewOrder?.()}
              className="w-full sm:w-auto"
            >
              <Button
                variant="ghost"
                className="w-full sm:w-auto h-11 px-5 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-secondary)] text-xs sm:text-sm font-semibold gap-2 cursor-pointer"
              >
                <Home className="h-4 w-4" />
                <span>Continue Shopping</span>
              </Button>
            </Link>
          </div>
        </section>

        {/* Key Metadata Grid */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-2xl border border-[var(--border)] bg-white p-4 shadow-xs space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
              <CalendarClock className="h-3.5 w-3.5 text-[var(--primary)]" />
              <span>Order Date &amp; Time</span>
            </div>
            <p className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
              {formattedOrderDate}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-white p-4 shadow-xs space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
              <Clock className="h-3.5 w-3.5 text-[var(--primary)]" />
              <span>Estimated Delivery</span>
            </div>
            <p className="text-xs sm:text-sm font-bold text-[var(--primary)]">
              {estimatedDeliveryDisplay}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-white p-4 shadow-xs space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
              <CreditCard className="h-3.5 w-3.5 text-[var(--primary)]" />
              <span>Payment Method &amp; Status</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs sm:text-sm font-bold text-[var(--text-primary)] truncate">
                {paymentMethodLabel}
              </p>
              <span
                className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                  paymentBadge.tone === "paid"
                    ? "bg-emerald-100 text-emerald-800"
                    : paymentBadge.tone === "failed"
                    ? "bg-rose-100 text-rose-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {paymentBadge.label}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-white p-4 shadow-xs space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
              <Receipt className="h-3.5 w-3.5 text-[var(--primary)]" />
              <span>Order Total</span>
            </div>
            <p className="text-sm sm:text-base font-extrabold text-[var(--text-primary)] tabular-nums">
              {formatCurrency(order.totalAmount)}
            </p>
          </div>
        </section>

        {/* Two Column Summary: Delivery Address + Items & Bill */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Delivery Address & Order Items */}
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-2xl border border-[var(--border)] bg-white p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2 pb-2.5 border-b border-[var(--border-light)]">
                <MapPin className="h-4 w-4 text-[var(--primary)]" />
                <h2 className="text-sm font-bold text-[var(--text-primary)]">
                  Delivery Address
                </h2>
              </div>
              <div className="space-y-1 text-xs sm:text-sm">
                <p className="font-bold text-[var(--text-primary)]">
                  {order.recipientName || "Customer"}
                  {order.phone ? (
                    <span className="font-normal text-[var(--text-secondary)]">
                      {" "}
                      • {order.phone}
                    </span>
                  ) : null}
                </p>
                <p className="text-[var(--text-secondary)] leading-relaxed">
                  {order.address || "Saved Delivery Address"}
                </p>
                {order.instruction && (
                  <p className="text-xs text-[var(--primary)] pt-1">
                    <span className="text-[var(--text-secondary)]">Instruction:</span>{" "}
                    {order.instruction}
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-white p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between pb-2.5 border-b border-[var(--border-light)]">
                <h2 className="text-sm font-bold text-[var(--text-primary)]">
                  Items Ordered ({totalUnits})
                </h2>
              </div>

              <ul className="divide-y divide-[var(--border-light)]">
                {order.items.map((item, idx) => (
                  <li
                    key={item.cartItemId || item.id || idx}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-12 w-12 shrink-0 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-1 flex items-center justify-center overflow-hidden">
                        <SafeImage
                          src={item.image_url}
                          alt={item.name}
                          width={44}
                          height={44}
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] truncate">
                          {item.name}
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {item.unit ? `${item.unit} • ` : ""}
                          {formatCurrency(item.price)} × {item.quantity}
                        </p>
                      </div>
                    </div>
                    <p className="text-xs sm:text-sm font-bold text-[var(--text-primary)] tabular-nums shrink-0">
                      {formatCurrency(Number(item.price || 0) * (item.quantity || 1))}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right: Price Breakdown & Invoice */}
          <div className="lg:col-span-5 rounded-2xl border border-[var(--border)] bg-white p-5 shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-[var(--text-primary)] pb-2.5 border-b border-[var(--border-light)]">
              Bill Summary
            </h2>

            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between text-[var(--text-secondary)]">
                <dt>Subtotal</dt>
                <dd className="font-medium text-[var(--text-primary)] tabular-nums">
                  {formatCurrency(productDiscount > 0 ? mrpTotal : subtotal)}
                </dd>
              </div>
              {productDiscount > 0 && (
                <div className="flex justify-between text-[var(--primary)]">
                  <dt>Product discount</dt>
                  <dd className="font-semibold tabular-nums">
                    -{formatCurrency(productDiscount)}
                  </dd>
                </div>
              )}
              {couponDiscount > 0 && (
                <div className="flex justify-between text-[var(--primary)]">
                  <dt>Coupon discount</dt>
                  <dd className="font-semibold tabular-nums">
                    -{formatCurrency(couponDiscount)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between text-[var(--text-secondary)]">
                <dt>Delivery charges</dt>
                <dd className="font-medium tabular-nums">
                  {deliveryFee === 0 ? (
                    <span className="font-bold text-[var(--primary)]">FREE</span>
                  ) : (
                    formatCurrency(deliveryFee)
                  )}
                </dd>
              </div>
              {handlingFee > 0 && (
                <div className="flex justify-between text-[var(--text-secondary)]">
                  <dt>Handling charges</dt>
                  <dd className="font-medium text-[var(--text-primary)] tabular-nums">
                    {formatCurrency(handlingFee)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between text-[var(--text-secondary)]">
                <dt>Taxes &amp; GST</dt>
                <dd className="font-medium text-[var(--text-primary)] tabular-nums">
                  {taxTotal > 0 ? formatCurrency(taxTotal) : "Included"}
                </dd>
              </div>
              <div className="pt-3 border-t border-dashed border-[var(--border)] flex justify-between items-baseline">
                <dt className="text-sm font-bold text-[var(--text-primary)]">
                  Order Total
                </dt>
                <dd className="text-lg font-extrabold text-[var(--text-primary)] tabular-nums">
                  {formatCurrency(order.totalAmount)}
                </dd>
              </div>
            </dl>

            {totalSavings > 0 && (
              <div className="rounded-xl bg-[var(--primary-light)] border border-[var(--primary)]/20 px-3 py-2 text-center text-xs font-semibold text-[var(--primary)]">
                You saved {formatCurrency(totalSavings)} on this order!
              </div>
            )}

            <OrderInvoiceButton
              orderId={order.orderId}
              orderNumber={displayOrderNumber}
              orderStatus={order.status}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
