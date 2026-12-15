"use client";

import React from "react";
import { RefreshCw } from "lucide-react";
import { OrderTimeline, OrderTimelineProps } from "@/components/orders/OrderTimeline";

export interface TrackingTimelineProps extends OrderTimelineProps {
  isLivePolling?: boolean;
  isRefreshing?: boolean;
  onRefresh?: () => void;
}

export function TrackingTimeline({
  isLivePolling = false,
  isRefreshing = false,
  onRefresh,
  ...timelineProps
}: TrackingTimelineProps) {
  return (
    <section
      aria-label="Live order tracking timeline"
      className="rounded-2xl border border-[var(--border)] bg-white p-4 sm:p-5 shadow-xs space-y-4"
    >
      <div className="flex items-center justify-between pb-3 border-b border-[var(--border-light)]">
        <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
          Order Progress
        </h3>

        <div className="flex items-center gap-2">
          {isLivePolling && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--primary-light)] px-2.5 py-1 text-[11px] font-semibold text-[var(--primary)]">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--primary)] opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--primary)]" />
              </span>
              <span>Live</span>
            </span>
          )}

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              title="Refresh tracking status"
              aria-label="Refresh tracking status"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin text-[var(--primary)]" : ""}`}
              />
            </button>
          )}
        </div>
      </div>

      <OrderTimeline {...timelineProps} />
    </section>
  );
}
