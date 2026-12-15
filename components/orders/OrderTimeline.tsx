"use client";

import React, { useMemo } from "react";
import {
  Check,
  CheckCircle2,
  ClipboardCheck,
  ChefHat,
  PackageCheck,
  UserCheck,
  Package,
  Bike,
  Home,
  XCircle,
} from "lucide-react";
import { OrderTrackingEvent } from "@/types/order";
import { normalizeStatusKey } from "@/lib/utils/order-helpers";

export interface TimelineStepDefinition {
  key: string;
  aliases: string[];
  title: string;
  description: string;
  icon: React.ElementType;
  isGranular?: boolean;
}

const CANONICAL_TIMELINE_STEPS: TimelineStepDefinition[] = [
  {
    key: "PLACED",
    aliases: ["PENDING", "PLACED", "ORDER_PLACED", "DELIVERY_CREATED"],
    title: "Order placed",
    description: "We have received your order",
    icon: ClipboardCheck,
  },
  {
    key: "CONFIRMED",
    aliases: ["CONFIRMED", "ORDER_CONFIRMED"],
    title: "Order confirmed",
    description: "Store has accepted your order",
    icon: CheckCircle2,
  },
  {
    key: "PREPARING",
    aliases: ["PROCESSING", "PREPARING", "IN_PROCESS", "ORDER_PROCESSING"],
    title: "Store is preparing your order",
    description: "Items are being handpicked and quality checked",
    icon: ChefHat,
  },
  {
    key: "PACKED",
    aliases: ["PACKED", "PACKING", "ORDER_PACKED"],
    title: "Order packed",
    description: "Sealed safely for delivery",
    icon: PackageCheck,
    isGranular: true,
  },
  {
    key: "PARTNER_ASSIGNED",
    aliases: ["PARTNER_ASSIGNED", "ASSIGNED", "RIDER_ASSIGNED", "ACCEPTED"],
    title: "Delivery partner assigned",
    description: "A delivery partner is assigned to your order",
    icon: UserCheck,
    isGranular: true,
  },
  {
    key: "PICKED_UP",
    aliases: ["PICKED_UP", "ORDER_PICKED_UP"],
    title: "Picked up",
    description: "Picked up from the store",
    icon: Package,
    isGranular: true,
  },
  {
    key: "OUT_FOR_DELIVERY",
    aliases: [
      "OUT_FOR_DELIVERY",
      "ON_THE_WAY",
      "IN_TRANSIT",
      "SHIPPED",
      "REACHED_GATE",
    ],
    title: "On the way",
    description: "Heading to your delivery address",
    icon: Bike,
  },
  {
    key: "DELIVERED",
    aliases: ["DELIVERED", "COMPLETED"],
    title: "Delivered",
    description: "Delivered to your doorstep",
    icon: Home,
  },
];

export interface OrderTimelineProps {
  currentStatus?: string | null;
  events?: OrderTrackingEvent[];
  supportedStatuses?: string[];
  hasAssignedPartner?: boolean;
  placedAt?: string | null;
  deliveredAt?: string | null;
  partnerName?: string | null;
  etaMinutes?: number | null;
  distanceKm?: number | null;
}

function formatEventTime(ts?: string | null): string | null {
  if (!ts) return null;
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function OrderTimeline({
  currentStatus = "PENDING",
  events = [],
  supportedStatuses,
  hasAssignedPartner = false,
  placedAt,
  deliveredAt,
  partnerName,
  etaMinutes,
  distanceKm,
}: OrderTimelineProps) {
  const normalizedCurrent = normalizeStatusKey(currentStatus);
  const isCancelled = normalizedCurrent === "CANCELLED";

  // Map backend events by normalized status/event_type
  const eventMap = useMemo(() => {
    const map = new Map<string, OrderTrackingEvent>();
    for (const ev of events || []) {
      const key = normalizeStatusKey(ev.status || ev.event_type || ev.eventType);
      if (key) map.set(key, ev);
    }
    return map;
  }, [events]);

  // Filter steps strictly to statuses supported by the actual backend
  const visibleSteps = useMemo(() => {
    if (supportedStatuses && supportedStatuses.length > 0) {
      const normalizedSupported = new Set(supportedStatuses.map(normalizeStatusKey));
      return CANONICAL_TIMELINE_STEPS.filter(
        (step) =>
          normalizedSupported.has(step.key) ||
          step.aliases.some(
            (alias) =>
              normalizedSupported.has(alias) ||
              alias === normalizedCurrent ||
              eventMap.has(alias)
          )
      );
    }

    // Core backend order statuses are always supported; granular milestones are shown
    // only when observed in backend events, currentStatus, or partner assignment
    return CANONICAL_TIMELINE_STEPS.filter((step) => {
      if (!step.isGranular) return true;
      if (step.key === "PARTNER_ASSIGNED" && hasAssignedPartner) return true;
      return step.aliases.some(
        (alias) => alias === normalizedCurrent || eventMap.has(alias)
      );
    });
  }, [supportedStatuses, normalizedCurrent, eventMap, hasAssignedPartner]);

  const currentStepIndex = useMemo(() => {
    if (isCancelled) return -1;
    // Match exact step in visibleSteps
    const directIdx = visibleSteps.findIndex(
      (s) => s.key === normalizedCurrent || s.aliases.includes(normalizedCurrent)
    );
    if (directIdx >= 0) return directIdx;

    // Fallback to canonical position if current status was mapped
    const canonicalIdx = CANONICAL_TIMELINE_STEPS.findIndex(
      (s) => s.key === normalizedCurrent || s.aliases.includes(normalizedCurrent)
    );
    if (canonicalIdx < 0) return 0;

    let bestVisibleIdx = 0;
    visibleSteps.forEach((step, idx) => {
      const cIdx = CANONICAL_TIMELINE_STEPS.findIndex((c) => c.key === step.key);
      if (cIdx <= canonicalIdx) {
        bestVisibleIdx = idx;
      }
    });
    return bestVisibleIdx;
  }, [isCancelled, visibleSteps, normalizedCurrent]);

  if (isCancelled) {
    const cancelEv = eventMap.get("CANCELLED");
    const cancelTime = formatEventTime(
      cancelEv?.created_at || cancelEv?.createdAt || cancelEv?.timestamp
    );

    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-5 space-y-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
            <XCircle className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-rose-900">Order Cancelled</h3>
            <p className="text-xs text-rose-700">
              {cancelEv?.notes ||
                cancelEv?.description ||
                "This order was cancelled and will not be delivered."}
              {cancelTime ? ` • ${cancelTime}` : ""}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ol className="relative space-y-0" aria-label="Order progress timeline">
      {visibleSteps.map((step, idx) => {
        const isDeliveredAll = normalizedCurrent === "DELIVERED";
        const isCompleted = isDeliveredAll
          ? idx <= currentStepIndex
          : idx < currentStepIndex;
        const isCurrent = !isDeliveredAll && idx === currentStepIndex;
        const isLast = idx === visibleSteps.length - 1;
        const Icon = step.icon;

        // Resolve matching backend event if available
        const matchedEvent = step.aliases
          .map((a) => eventMap.get(a))
          .find(Boolean);

        const eventTime = formatEventTime(
          matchedEvent?.created_at ||
            matchedEvent?.createdAt ||
            matchedEvent?.timestamp ||
            (step.key === "PLACED" ? placedAt : null) ||
            (step.key === "DELIVERED" ? deliveredAt : null)
        );

        let subtext = matchedEvent?.notes || matchedEvent?.description || step.description;
        if (step.key === "PARTNER_ASSIGNED" && partnerName && !matchedEvent?.notes) {
          subtext = `${partnerName} assigned to deliver your order`;
        } else if (
          step.key === "OUT_FOR_DELIVERY" &&
          isCurrent &&
          distanceKm !== null &&
          distanceKm !== undefined
        ) {
          subtext = `${distanceKm} km away${etaMinutes ? ` • ~${etaMinutes} mins` : ""}`;
        } else if (step.key === "DELIVERED" && !isCompleted && etaMinutes) {
          subtext = `Expected in ~${etaMinutes} mins`;
        }

        return (
          <li key={step.key} className="relative flex gap-4 pb-6 last:pb-0">
            {!isLast && (
              <span
                aria-hidden="true"
                className={`absolute left-[17px] top-9 h-[calc(100%-1.5rem)] w-[2px] transition-colors ${
                  isCompleted ? "bg-[var(--primary)]" : "bg-[var(--border)]"
                }`}
              />
            )}

            <div
              className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-all ${
                isCompleted
                  ? "bg-[var(--primary)] text-white shadow-xs"
                  : isCurrent
                  ? "bg-white text-[var(--primary)] border-2 border-[var(--primary)] ring-4 ring-[var(--primary)]/15"
                  : "bg-[var(--surface-secondary)] text-[var(--text-muted)] border border-[var(--border)]"
              }`}
            >
              {isCompleted ? (
                <Check className="h-4 w-4 stroke-[2.5]" />
              ) : (
                <Icon className="h-4 w-4" />
              )}
            </div>

            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex items-center justify-between gap-2">
                <p
                  className={`text-xs sm:text-sm ${
                    isCompleted || isCurrent
                      ? "font-bold text-[var(--text-primary)]"
                      : "font-medium text-[var(--text-muted)]"
                  }`}
                >
                  {step.title}
                </p>
                {eventTime && (
                  <span className="shrink-0 text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
                    {eventTime}
                  </span>
                )}
              </div>
              <p
                className={`text-xs mt-0.5 ${
                  isCurrent
                    ? "text-[var(--primary)] font-medium"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                {subtext}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
