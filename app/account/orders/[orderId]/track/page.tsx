"use client";

import React, { use, useEffect } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Package,
  MapPin,
  AlertCircle,
  RefreshCw,
  Headphones,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TrackingMap } from "@/components/tracking/TrackingMap";
import { DeliveryETA } from "@/components/tracking/DeliveryETA";
import { DeliveryStatus } from "@/components/tracking/DeliveryStatus";
import { DeliveryPartnerCard } from "@/components/tracking/DeliveryPartnerCard";
import { TrackingTimeline } from "@/components/tracking/TrackingTimeline";
import { OrderSummary } from "@/components/orders/OrderSummary";
import { useAuth } from "@/hooks/use-auth";
import { useOrderTracking } from "@/hooks/use-order-tracking";
import { extractOrderAddress } from "@/lib/utils/order-helpers";

export default function LiveOrderTrackingPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = use(params);
  const { isAuthenticated, isMounted, openLogin } = useAuth();

  const {
    order,
    trackingSummary,
    events,
    currentStatus,
    isDelivered,
    isCancelled,
    partner,
    partnerCoords,
    storeCoords,
    storeName,
    customerCoords,
    routePolyline,
    lastLocationUpdatedAt,
    distanceRemainingKm,
    etaMinutes,
    estimatedDeliveryAt,
    isLoading,
    isRefreshing,
    isError,
    isPollingActive,
    refetchAll,
  } = useOrderTracking(orderId, { pollingIntervalMs: 8000 });

  useEffect(() => {
    if (isMounted && !isAuthenticated) {
      openLogin(`/account/orders/${orderId}/track`);
    }
  }, [isMounted, isAuthenticated, openLogin, orderId]);

  if (!isMounted || (isLoading && !order)) {
    return (
      <div className="min-h-screen bg-[var(--background)] py-6 sm:py-8">
        <div className="container mx-auto max-w-6xl px-4 space-y-5">
          <Skeleton className="h-10 w-64 rounded-xl" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Skeleton className="lg:col-span-7 h-[360px] sm:h-[440px] rounded-2xl" />
            <div className="lg:col-span-5 space-y-4">
              <Skeleton className="h-24 rounded-2xl" />
              <Skeleton className="h-24 rounded-2xl" />
              <Skeleton className="h-64 rounded-2xl" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[var(--background)] py-16 px-4">
        <div className="mx-auto max-w-md rounded-2xl border border-[var(--border)] bg-white p-8 text-center space-y-4 shadow-xs">
          <Package className="h-10 w-10 mx-auto text-[var(--primary)]" />
          <h1 className="text-lg font-bold text-[var(--text-primary)]">
            Sign in to track your order
          </h1>
          <Button
            onClick={() => openLogin(`/account/orders/${orderId}/track`)}
            className="h-10 px-5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-bold cursor-pointer"
          >
            Sign In
          </Button>
        </div>
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="min-h-screen bg-[var(--background)] py-16 px-4">
        <div className="mx-auto max-w-md rounded-2xl border border-[var(--border)] bg-white p-8 text-center space-y-4 shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
            <AlertCircle className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg font-bold text-[var(--text-primary)]">
              Unable to Load Tracking
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
              We couldn&apos;t retrieve live tracking data for this order right now.
            </p>
          </div>
          <div className="flex items-center justify-center gap-2.5">
            <Button
              variant="outline"
              onClick={refetchAll}
              className="h-9 px-4 rounded-xl text-xs font-semibold gap-1.5 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </Button>
            <Link href="/orders">
              <Button className="h-9 px-4 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-bold cursor-pointer">
                My Orders
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const orderNumber =
    trackingSummary?.orderNumber ||
    order.orderNumber ||
    order.order_number ||
    order.id;
  const addr = extractOrderAddress(order);
  const createdIso = order.createdAt || order.created_at || order.placed_at;

  return (
    <div className="min-h-screen bg-[var(--background)] py-5 sm:py-8 pb-14">
      <div className="container mx-auto max-w-6xl px-4 space-y-5">
        {/* Top Navigation Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-light)]">
          <div className="flex items-center gap-3">
            <Link href={`/account/orders/${order.id}`}>
              <Button
                variant="outline"
                size="sm"
                className="h-9 px-3 rounded-xl border-[var(--border)] bg-white text-xs font-semibold gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Order Details</span>
              </Button>
            </Link>
            <div>
              <h1 className="text-base sm:text-xl font-extrabold text-[var(--text-primary)] tracking-tight">
                Live Order Tracking
              </h1>
              <p className="text-xs text-[var(--text-secondary)] font-mono">
                Order #{orderNumber}
              </p>
            </div>
          </div>

          <Link href={`/contact?orderId=${order.id}`}>
            <Button
              variant="outline"
              size="sm"
              className="h-9 px-3.5 rounded-xl border-[var(--border)] bg-white text-xs font-semibold gap-1.5 cursor-pointer"
            >
              <Headphones className="h-3.5 w-3.5 text-[var(--primary)]" />
              <span>Need Help?</span>
            </Button>
          </Link>
        </header>

        {/* Responsive Grid:
            Mobile (<lg): Map (order-1) -> ETA/Status/Partner/Timeline (order-2) -> Order Details (order-3)
            Desktop (lg+): Left 7 cols [Map, Order Details] | Right 5 cols [ETA, Status, Partner, Timeline] */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Interactive Map (Top on Mobile, Large Left on Desktop) */}
          <div className="lg:col-span-7 lg:col-start-1 lg:row-start-1 order-1">
            <TrackingMap
              customerCoords={customerCoords}
              storeCoords={storeCoords}
              partnerCoords={partnerCoords}
              routePolyline={routePolyline}
              storeName={storeName}
              customerAddress={addr.fullAddress}
              partnerName={partner?.name}
              lastLocationUpdatedAt={lastLocationUpdatedAt}
              distanceRemainingKm={distanceRemainingKm}
              isDelivered={isDelivered}
              isCancelled={isCancelled}
              className="h-[290px] sm:h-[380px] lg:h-[460px]"
            />
          </div>

          {/* Live Status, ETA, Delivery Partner & Timeline (Below Map on Mobile, Right Column on Desktop) */}
          <div className="lg:col-span-5 lg:col-start-8 lg:row-start-1 lg:row-span-2 order-2 space-y-4">
            <DeliveryETA
              etaMinutes={etaMinutes}
              estimatedDeliveryAt={estimatedDeliveryAt}
              distanceRemainingKm={distanceRemainingKm}
              isDelivered={isDelivered}
              isCancelled={isCancelled}
              deliveredAt={
                trackingSummary?.orderTiming?.deliveredAt ||
                order.deliveredAt ||
                order.delivered_at
              }
            />

            <DeliveryStatus
              status={currentStatus}
              partnerName={partner?.name}
              isLivePolling={isPollingActive}
            />

            {/* Shown only with partner info once assigned */}
            <DeliveryPartnerCard
              partner={partner}
              orderStatus={currentStatus}
              orderId={order.id}
            />

            <TrackingTimeline
              currentStatus={currentStatus}
              events={events}
              supportedStatuses={
                trackingSummary?.supportedStatuses || order.supportedStatuses
              }
              hasAssignedPartner={Boolean(partner)}
              placedAt={createdIso}
              deliveredAt={
                trackingSummary?.orderTiming?.deliveredAt ||
                order.deliveredAt ||
                order.delivered_at
              }
              partnerName={partner?.name}
              etaMinutes={etaMinutes}
              distanceKm={distanceRemainingKm}
              isLivePolling={isPollingActive}
              isRefreshing={isRefreshing}
              onRefresh={refetchAll}
            />
          </div>

          {/* Delivery Address & Order Summary (Bottom on Mobile, Below Map on Desktop) */}
          <div className="lg:col-span-7 lg:col-start-1 lg:row-start-2 order-3 space-y-4">
            <div className="rounded-2xl border border-[var(--border)] bg-white p-4 sm:p-5 shadow-xs space-y-2.5">
              <div className="flex items-center justify-between pb-2 border-b border-[var(--border-light)]">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[var(--primary)]" />
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    Delivering To
                  </h3>
                </div>
                <Link
                  href={`/account/orders/${order.id}`}
                  className="text-xs font-semibold text-[var(--primary)] hover:underline"
                >
                  Full Order Details →
                </Link>
              </div>
              <div className="text-xs sm:text-sm space-y-0.5">
                {addr.recipientName && (
                  <p className="font-bold text-[var(--text-primary)]">
                    {addr.recipientName}
                    {addr.recipientPhone ? ` • ${addr.recipientPhone}` : ""}
                  </p>
                )}
                <p className="text-[var(--text-secondary)]">
                  {addr.fullAddress}
                </p>
              </div>
            </div>

            <OrderSummary order={order} showItems={true} compact={true} />
          </div>
        </div>
      </div>
    </div>
  );
}
