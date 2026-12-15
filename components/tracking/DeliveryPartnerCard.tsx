"use client";

import React from "react";
import Link from "next/link";
import {
  Bike,
  Phone,
  MessageCircle,
  Star,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SafeImage } from "@/components/ui/safe-image";
import { TrackingDeliveryPartner } from "@/types/order";
import { maskPhoneNumber } from "@/lib/utils/order-helpers";
import { toast } from "sonner";

export interface DeliveryPartnerCardProps {
  partner: TrackingDeliveryPartner | null;
  orderStatus?: string;
  orderId?: string;
}

export function DeliveryPartnerCard({
  partner,
  orderStatus,
  orderId,
}: DeliveryPartnerCardProps) {
  // Display delivery partner details ONLY after assignment
  if (!partner) {
    const normalized = (orderStatus || "").toUpperCase();
    const isTerminal =
      normalized === "DELIVERED" || normalized === "CANCELLED";
    if (isTerminal) return null;

    return (
      <div className="rounded-2xl border border-[var(--border)] bg-white p-4 sm:p-5 shadow-xs flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-200/70">
            <Bike className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              Delivery Partner Not Assigned Yet
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              A delivery executive will appear here as soon as your order is assigned.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const avatarSrc = partner.photoUrl || partner.photo || partner.avatarUrl;
  const maskedPhone =
    partner.maskedPhone ||
    (partner.phone ? maskPhoneNumber(partner.phone) : null);

  const vehicleText =
    partner.vehicleDetails ||
    [partner.vehicleType, partner.vehicleNumber].filter(Boolean).join(" • ") ||
    null;

  const handleCall = () => {
    if (partner.phone) {
      window.location.href = `tel:${partner.phone}`;
      return;
    }
    toast.info("Masked calling is unavailable for this delivery right now.");
  };

  return (
    <section
      aria-label="Delivery partner details"
      className="rounded-2xl border border-[var(--border)] bg-white p-4 sm:p-5 shadow-xs space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          {/* Profile Image */}
          <div className="relative h-13 w-13 shrink-0 rounded-full border-2 border-[var(--primary)]/25 bg-[var(--primary-light)] flex items-center justify-center overflow-hidden">
            {avatarSrc ? (
              <SafeImage
                src={avatarSrc}
                alt={partner.name}
                width={52}
                height={52}
                className="h-full w-full object-cover"
              />
            ) : (
              <UserRound className="h-6 w-6 text-[var(--primary)]" />
            )}
          </div>

          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)] truncate">
                {partner.name}
              </h3>
              {typeof partner.rating === "number" && (
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                  <Star className="h-2.5 w-2.5 fill-amber-500 text-amber-500" />
                  {partner.rating.toFixed(1)}
                </span>
              )}
            </div>

            {vehicleText && (
              <p className="text-xs text-[var(--text-secondary)] truncate">
                {vehicleText}
              </p>
            )}

            {maskedPhone && (
              <p className="text-[11px] font-mono text-[var(--text-muted)]">
                {maskedPhone}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href={orderId ? `/contact?orderId=${orderId}` : "/contact"}
            className="flex-1 sm:flex-none"
          >
            <Button
              type="button"
              variant="outline"
              className="w-full h-10 px-4 rounded-xl border-[var(--border)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-secondary)] gap-1.5 cursor-pointer"
            >
              <MessageCircle className="h-4 w-4 text-[var(--primary)]" />
              <span>Support</span>
            </Button>
          </Link>

          <Button
            type="button"
            onClick={handleCall}
            disabled={!partner.phone}
            className="flex-1 sm:flex-none h-10 px-4 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-bold gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Phone className="h-4 w-4" />
            <span>Call Partner</span>
          </Button>
        </div>
      </div>

      <div className="pt-2.5 border-t border-[var(--border-light)] flex items-center gap-1.5 text-[11px] text-[var(--primary)] font-medium">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
        <span>Verified Tiding delivery partner • Contactless drop-off available</span>
      </div>
    </section>
  );
}
