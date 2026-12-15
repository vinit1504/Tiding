"use client";

import React from "react";
import { Skeleton } from "@/components/ui/skeleton";

export function CheckoutSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading checkout"
      className="min-h-screen bg-[var(--background)] py-6 sm:py-8"
    >
      <div className="container mx-auto max-w-7xl px-4 space-y-6">
        {/* Header Skeleton (matches CheckoutPageHeader) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border-light)]">
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-28 rounded-xl" />
            <div className="h-4 w-px bg-[var(--border)]" />
            <Skeleton className="h-7 w-28 rounded-lg" />
          </div>
          <Skeleton className="h-8 w-56 rounded-full bg-[var(--primary-light)]/70 border-[var(--primary)]/20" />
        </div>

        {/* Stepper Skeleton (matches CheckoutStepper) */}
        <div className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between max-w-3xl mx-auto">
            {[1, 2, 3].map((step, idx) => (
              <React.Fragment key={step}>
                <div className="flex items-center gap-3 sm:gap-3.5">
                  <Skeleton
                    className={`h-10 w-10 sm:h-12 sm:w-12 rounded-full shrink-0 ${
                      step === 1
                        ? "bg-[var(--primary-light)] border-2 border-[var(--primary)]/40"
                        : ""
                    }`}
                  />
                  <div className="space-y-1.5">
                    <Skeleton className="h-2.5 w-10 rounded" />
                    <Skeleton className="h-3.5 w-14 sm:w-24 rounded" />
                    <Skeleton className="hidden md:block h-2.5 w-20 rounded" />
                  </div>
                </div>
                {idx < 2 && (
                  <div className="flex-1 mx-2 sm:mx-5">
                    <Skeleton className="h-[2px] w-full rounded-full" />
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Main 2-column layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Step 1 Product Details Skeleton */}
          <div className="lg:col-span-8 space-y-4">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 shadow-xs space-y-5">
              {/* Step 1 Header */}
              <div className="flex items-center gap-3 pb-4 border-b border-[var(--border-light)]">
                <Skeleton className="h-10 w-10 rounded-xl shrink-0 bg-[var(--primary-light)]/60" />
                <div className="space-y-2 flex-1">
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-5 w-44 rounded" />
                    <Skeleton className="h-5 w-16 rounded-full bg-[var(--primary-light)]/60" />
                  </div>
                  <Skeleton className="h-3.5 w-3/4 sm:w-96 rounded" />
                </div>
              </div>

              {/* 3 Item Rows */}
              <div className="divide-y divide-[var(--border-light)]">
                {[1, 2, 3].map((row) => (
                  <div
                    key={row}
                    className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start sm:items-center gap-3.5 flex-1">
                      <Skeleton className="h-16 w-16 sm:h-20 sm:w-20 shrink-0 rounded-xl" />
                      <div className="space-y-2 flex-1">
                        <Skeleton className="h-4 w-3/4 sm:w-1/2 rounded" />
                        <div className="flex items-center gap-2">
                          <Skeleton className="h-5 w-14 rounded-md" />
                          <Skeleton className="h-4 w-12 rounded" />
                          <Skeleton className="h-4 w-16 rounded bg-[var(--primary-light)]/50" />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-5 pt-2 sm:pt-0 border-t sm:border-t-0 border-[var(--border-light)]">
                      <Skeleton className="h-9 w-24 rounded-xl" />
                      <div className="space-y-1 text-right">
                        <Skeleton className="h-4 w-16 rounded ml-auto" />
                        <Skeleton className="h-3 w-12 rounded ml-auto" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Assurance Badges */}
              <div className="rounded-xl bg-[var(--surface-secondary)]/60 border border-[var(--border)] p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <Skeleton className="h-4 w-36 rounded" />
                <Skeleton className="h-4 w-40 rounded" />
                <Skeleton className="h-4 w-36 rounded" />
              </div>
            </div>

            <Skeleton className="h-11 w-full sm:w-36 rounded-xl" />
          </div>

          {/* Right Column: FinalBillSummary Skeleton */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[var(--border-light)]">
                <Skeleton className="h-5 w-28 rounded" />
                <Skeleton className="h-4 w-16 rounded" />
              </div>

              <div className="space-y-3">
                {[1, 2, 3, 4].map((line) => (
                  <div key={line} className="flex items-center justify-between">
                    <Skeleton className="h-3.5 w-28 rounded" />
                    <Skeleton className="h-3.5 w-14 rounded" />
                  </div>
                ))}

                <div className="pt-3 border-t border-[var(--border)] flex items-baseline justify-between">
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-28 rounded" />
                    <Skeleton className="h-3 w-28 rounded" />
                  </div>
                  <Skeleton className="h-6 w-20 rounded" />
                </div>
              </div>

              <Skeleton className="h-9 w-full rounded-xl bg-[var(--primary-light)]/50" />
              <Skeleton className="h-11 w-full rounded-xl bg-[var(--primary-light)]/80" />

              <div className="space-y-2 pt-1 flex flex-col items-center">
                <Skeleton className="h-3.5 w-36 rounded" />
                <Skeleton className="h-3 w-56 rounded" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
