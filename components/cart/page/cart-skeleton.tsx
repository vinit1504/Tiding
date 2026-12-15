"use client";

import React from "react";
import { Skeleton } from "@/components/ui/skeleton";

export function CartSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading shopping cart"
      className="min-h-screen bg-[var(--background)] py-6 sm:py-8"
    >
      <div className="container mx-auto max-w-7xl px-4 space-y-6">
        {/* Header Skeleton (matches CartHeader) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border-light)]">
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-36 rounded-xl" />
            <div className="h-4 w-px bg-[var(--border)]" />
            <div className="flex items-baseline gap-2">
              <Skeleton className="h-7 w-36 sm:w-44 rounded-lg" />
              <Skeleton className="h-4 w-16 rounded-md" />
            </div>
          </div>
          <Skeleton className="h-8 w-48 rounded-full bg-[var(--primary-light)]/70 border-[var(--primary)]/20" />
        </div>

        {/* Main 2-column layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Delivery Banner + Items List */}
          <div className="lg:col-span-8 space-y-4">
            {/* DeliveryInfoBanner Skeleton */}
            <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xs">
              <div className="flex items-center justify-between border-b border-[var(--border-light)] bg-[var(--surface-secondary)]/50 px-4 py-2.5">
                <Skeleton className="h-3.5 w-24 rounded" />
                <Skeleton className="h-5 w-20 rounded-full bg-[var(--primary-light)]/60" />
              </div>
              <div className="flex items-start justify-between gap-3 p-4 sm:p-5">
                <div className="flex items-start gap-3.5 flex-1">
                  <Skeleton className="h-11 w-11 rounded-xl shrink-0 bg-[var(--primary-light)]/50" />
                  <div className="space-y-2 flex-1 max-w-md pt-0.5">
                    <Skeleton className="h-4 w-16 rounded" />
                    <Skeleton className="h-4 w-3/4 rounded" />
                    <Skeleton className="h-3.5 w-1/2 rounded" />
                  </div>
                </div>
                <Skeleton className="h-9 w-24 rounded-xl shrink-0" />
              </div>
              <div className="border-t border-[var(--border-light)] bg-[var(--primary-light)]/25 px-4 py-2.5">
                <Skeleton className="h-3.5 w-48 rounded" />
              </div>
            </div>

            {/* Items List Header */}
            <div className="flex items-center justify-between px-1 pt-1">
              <Skeleton className="h-5 w-44 rounded-md" />
              <Skeleton className="h-8 w-24 rounded-lg" />
            </div>

            {/* 3 CartItemRow Skeletons */}
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="flex flex-col gap-4 p-4 sm:p-5 rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-2xs"
                >
                  <div className="flex items-start gap-4">
                    <Skeleton className="h-20 w-20 sm:h-24 sm:w-24 shrink-0 rounded-2xl" />
                    <div className="flex-1 min-w-0 space-y-2.5 pt-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-2 flex-1">
                          <Skeleton className="h-4 w-3/4 sm:w-1/2 rounded" />
                          <Skeleton className="h-3.5 w-20 rounded-md" />
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Skeleton className="h-8 w-8 rounded-full" />
                          <Skeleton className="h-8 w-8 rounded-full" />
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-2">
                        <div className="flex items-center gap-2">
                          <Skeleton className="h-5 w-14 rounded" />
                          <Skeleton className="h-3.5 w-10 rounded" />
                        </div>
                        <div className="flex items-center gap-3">
                          <Skeleton className="h-9 w-24 rounded-xl" />
                          <Skeleton className="h-5 w-16 rounded" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Coupon Card + Bill Details */}
          <div className="lg:col-span-4 space-y-4">
            {/* CartCouponCard Skeleton */}
            <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xs">
              <div className="flex items-center justify-between border-b border-[var(--border-light)] bg-[var(--surface-secondary)]/50 px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <Skeleton className="h-8 w-8 rounded-xl bg-[var(--primary-light)]/60" />
                  <Skeleton className="h-4 w-28 rounded" />
                </div>
                <Skeleton className="h-7 w-20 rounded-full bg-[var(--primary-light)]/50" />
              </div>
              <div className="p-4 space-y-3">
                <div className="flex items-center gap-2 rounded-xl border border-dashed border-[var(--border)] p-2">
                  <Skeleton className="h-9 flex-1 rounded-lg" />
                  <Skeleton className="h-9 w-20 rounded-lg bg-[var(--primary-light)]/70" />
                </div>
                <Skeleton className="h-3 w-5/6 rounded" />
              </div>
            </div>

            {/* CartBillDetails Skeleton */}
            <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
              <div className="flex items-center justify-between border-b border-[var(--border-light)] bg-[var(--primary-light)]/35 px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <Skeleton className="h-9 w-9 rounded-xl bg-[var(--primary-light)]" />
                  <Skeleton className="h-5 w-28 rounded" />
                </div>
                <Skeleton className="h-6 w-16 rounded-full" />
              </div>

              <div className="space-y-4 p-5">
                <Skeleton className="h-14 w-full rounded-xl bg-[var(--primary-light)]/40" />

                <div className="space-y-3">
                  {[1, 2, 3, 4].map((row) => (
                    <div key={row} className="flex items-center justify-between">
                      <Skeleton className="h-3.5 w-28 rounded" />
                      <Skeleton className="h-3.5 w-16 rounded" />
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-secondary)]/50 px-4 py-3">
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-24 rounded" />
                    <Skeleton className="h-3 w-28 rounded" />
                  </div>
                  <Skeleton className="h-6 w-20 rounded" />
                </div>

                <Skeleton className="h-10 w-full rounded-xl bg-[var(--primary-light)]/50" />
                <Skeleton className="h-14 w-full rounded-xl bg-[var(--primary-light)]/80" />

                <div className="flex justify-center border-t border-[var(--border-light)] pt-3">
                  <Skeleton className="h-3.5 w-56 rounded" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Recommendations Skeleton */}
        <div className="pt-4">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-[var(--border-light)]">
              <div className="flex items-center gap-2">
                <Skeleton className="h-7 w-7 rounded-lg bg-[var(--primary-light)]/60" />
                <Skeleton className="h-5 w-44 rounded" />
              </div>
              <Skeleton className="h-8 w-64 rounded-xl" />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
              {[1, 2, 3, 4, 5, 6].map((card) => (
                <div
                  key={card}
                  className={`rounded-2xl border border-[var(--border-light)] bg-[var(--surface)] p-2 space-y-2.5 ${
                    card > 2 ? "hidden sm:block" : ""
                  } ${card > 4 ? "sm:hidden lg:block" : ""}`}
                >
                  <Skeleton className="aspect-square w-full rounded-xl" />
                  <Skeleton className="h-3 w-12 rounded" />
                  <Skeleton className="h-4 w-4/5 rounded" />
                  <div className="flex items-center justify-between pt-1">
                    <Skeleton className="h-4 w-12 rounded" />
                    <Skeleton className="h-8 w-16 rounded-lg" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
