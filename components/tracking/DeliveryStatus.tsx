"use client";

import React from "react";
import {
  CheckCircle2,
  Clock,
  Package,
  Truck,
  XCircle,
  ChefHat,
  UserCheck,
} from "lucide-react";
import { normalizeStatusKey } from "@/lib/utils/order-helpers";

export interface DeliveryStatusProps {
  status?: string | null;
  partnerName?: string | null;
  isLivePolling?: boolean;
}

export function DeliveryStatus({
  status = "PENDING",
  partnerName,
  isLivePolling = false,
}: DeliveryStatusProps) {
  const key = normalizeStatusKey(status);

  const meta = (() => {
    switch (key) {
      case "DELIVERED":
      case "COMPLETED":
        return {
          title: "Order Delivered",
          subtitle: "Your order has arrived safely at your doorstep.",
          badge: "Delivered",
          tone: "bg-emerald-50 text-emerald-800 border-emerald-200",
          icon: CheckCircle2,
        };
      case "CANCELLED":
        return {
          title: "Order Cancelled",
          subtitle: "This order has been cancelled.",
          badge: "Cancelled",
          tone: "bg-rose-50 text-rose-800 border-rose-200",
          icon: XCircle,
        };
      case "REACHED_GATE":
        return {
          title: partnerName
            ? `${partnerName} has arrived at your gate`
            : "Delivery partner arrived at gate",
          subtitle: "Please collect your order at your doorstep or gate.",
          badge: "Arrived",
          tone: "bg-emerald-50 text-emerald-800 border-emerald-200",
          icon: Truck,
        };
      case "OUT_FOR_DELIVERY":
      case "ON_THE_WAY":
      case "IN_TRANSIT":
      case "SHIPPED":
        return {
          title: partnerName
            ? `${partnerName} is on the way`
            : "Out for Delivery",
          subtitle: "Your order is heading to your delivery address.",
          badge: "On the Way",
          tone: "bg-emerald-50 text-emerald-800 border-emerald-200",
          icon: Truck,
        };
      case "PICKED_UP":
        return {
          title: "Order Picked Up",
          subtitle: partnerName
            ? `${partnerName} has picked up your order from the store.`
            : "Your order has been picked up by the delivery partner.",
          badge: "Picked Up",
          tone: "bg-emerald-50 text-emerald-800 border-emerald-200",
          icon: Package,
        };
      case "PARTNER_ASSIGNED":
      case "ASSIGNED":
        return {
          title: "Delivery Partner Assigned",
          subtitle: partnerName
            ? `${partnerName} will pick up your order shortly.`
            : "Delivery executive assigned.",
          badge: "Partner Assigned",
          tone: "bg-sky-50 text-sky-800 border-sky-200",
          icon: UserCheck,
        };
      case "PACKED":
        return {
          title: "Order Packed",
          subtitle: "Your items are packed and awaiting pickup.",
          badge: "Packed",
          tone: "bg-sky-50 text-sky-800 border-sky-200",
          icon: Package,
        };
      case "PROCESSING":
      case "PREPARING":
        return {
          title: "Store is Preparing Your Order",
          subtitle: "Your fresh items are being picked and packed.",
          badge: "Preparing",
          tone: "bg-amber-50 text-amber-800 border-amber-200",
          icon: ChefHat,
        };
      case "CONFIRMED":
        return {
          title: "Order Confirmed",
          subtitle: "The store has confirmed your order.",
          badge: "Confirmed",
          tone: "bg-emerald-50 text-emerald-800 border-emerald-200",
          icon: CheckCircle2,
        };
      default:
        return {
          title: "Order Placed",
          subtitle: "Waiting for store confirmation.",
          badge: "Placed",
          tone: "bg-amber-50 text-amber-800 border-amber-200",
          icon: Clock,
        };
    }
  })();

  const Icon = meta.icon;

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-white p-4 sm:p-5 shadow-xs flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-light)] text-[var(--primary)]">
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-bold text-[var(--text-primary)] truncate">
            {meta.title}
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            {meta.subtitle}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${meta.tone}`}
        >
          {isLivePolling && (
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-current" />
            </span>
          )}
          <span>{meta.badge}</span>
        </span>
      </div>
    </div>
  );
}
