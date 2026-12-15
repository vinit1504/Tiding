"use client";

import React from "react";
import { Clock, Navigation, CheckCircle2 } from "lucide-react";

export interface DeliveryETAProps {
  etaMinutes?: number | null;
  estimatedDeliveryAt?: string | null;
  distanceRemainingKm?: number | null;
  isDelivered?: boolean;
  isCancelled?: boolean;
  deliveredAt?: string | null;
}

export function DeliveryETA({
  etaMinutes,
  estimatedDeliveryAt,
  distanceRemainingKm,
  isDelivered = false,
  isCancelled = false,
  deliveredAt,
}: DeliveryETAProps) {
  if (isCancelled) return null;

  const formattedEtaClock = estimatedDeliveryAt
    ? new Date(estimatedDeliveryAt).toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
    : null;

  const formattedDeliveredAt = deliveredAt
    ? new Date(deliveredAt).toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
    : null;

  return (
    <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-r from-[#EAF8EA] via-white to-white p-4 sm:p-5 shadow-xs flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] text-white shadow-xs">
          {isDelivered ? (
            <CheckCircle2 className="h-5 w-5" />
          ) : (
            <Clock className="h-5 w-5" />
          )}
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--primary)]">
            {isDelivered ? "Delivered" : "Estimated Delivery Time"}
          </p>
          <p className="text-base sm:text-lg font-extrabold text-[var(--text-primary)]">
            {isDelivered
              ? formattedDeliveredAt
                ? `Delivered at ${formattedDeliveredAt}`
                : "Order Delivered"
              : typeof etaMinutes === "number" && etaMinutes > 0
              ? `Arriving in ~${etaMinutes} mins`
              : formattedEtaClock
              ? `Expected by ${formattedEtaClock}`
              : "Calculating live ETA..."}
          </p>
        </div>
      </div>

      {!isDelivered &&
        distanceRemainingKm !== null &&
        distanceRemainingKm !== undefined && (
          <div className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] shrink-0">
            <Navigation className="h-3.5 w-3.5 text-[var(--primary)]" />
            <span>{distanceRemainingKm} km</span>
          </div>
        )}
    </div>
  );
}
