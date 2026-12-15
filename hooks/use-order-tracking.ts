"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  useOrderDetailQuery,
  useOrderTrackingEventsQuery,
  useOrderTrackingSummaryQuery,
} from "@/queries/order/use-order-queries";
import {
  calculateDistanceKm,
  extractOrderAddress,
  isTerminalOrderStatus,
  normalizeStatusKey,
  parseValidCoordinates,
} from "@/lib/utils/order-helpers";
import { TrackingCoordinates, TrackingDeliveryPartner } from "@/types/order";

export interface UseOrderTrackingOptions {
  pollingIntervalMs?: number;
  enablePolling?: boolean;
}

export function useOrderTracking(
  orderId: string,
  options: UseOrderTrackingOptions = {}
) {
  const { pollingIntervalMs = 8000, enablePolling = true } = options;
  const [isPageVisible, setIsPageVisible] = useState<boolean>(
    typeof document === "undefined" ? true : !document.hidden
  );

  // Fetch authoritative order details
  const {
    data: order,
    isLoading: isOrderLoading,
    isError: isOrderError,
    error: orderError,
    refetch: refetchOrder,
  } = useOrderDetailQuery(orderId);

  const initialStatus = order?.status;
  const initialIsTerminal = isTerminalOrderStatus(initialStatus);

  const activeInterval =
    enablePolling && isPageVisible && !initialIsTerminal
      ? pollingIntervalMs
      : false;

  const {
    data: trackingSummary,
    isLoading: isSummaryLoading,
    refetch: refetchSummary,
    isFetching: isSummaryFetching,
  } = useOrderTrackingSummaryQuery(orderId, {
    enabled: Boolean(orderId),
    refetchInterval: activeInterval,
  });

  const currentStatus =
    trackingSummary?.status || order?.status || "PENDING";
  const isTerminal = isTerminalOrderStatus(currentStatus);

  const {
    data: events = [],
    isLoading: isEventsLoading,
    refetch: refetchEvents,
  } = useOrderTrackingEventsQuery(orderId, {
    enabled: Boolean(orderId),
    refetchInterval:
      enablePolling && isPageVisible && !isTerminal ? pollingIntervalMs + 4000 : false,
  });

  const refetchAll = useCallback(async () => {
    if (!orderId) return;
    await Promise.allSettled([
      refetchOrder(),
      refetchSummary(),
      refetchEvents(),
    ]);
  }, [orderId, refetchOrder, refetchSummary, refetchEvents]);

  // Refetch latest order state when page becomes active/visible again; pause polling when hidden
  useEffect(() => {
    if (typeof document === "undefined") return;

    const handleVisibilityChange = () => {
      const visible = !document.hidden;
      setIsPageVisible(visible);
      if (visible && !isTerminal) {
        refetchAll();
      }
    };

    const handleWindowFocus = () => {
      if (!document.hidden && !isTerminal) {
        refetchAll();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleWindowFocus);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleWindowFocus);
    };
  }, [isTerminal, refetchAll]);

  // Merge partner info from tracking summary or order payload (never fabricate)
  const partner: TrackingDeliveryPartner | null = useMemo(() => {
    if (trackingSummary?.assignedPartner) {
      return trackingSummary.assignedPartner;
    }
    const orderPartner = order?.assignedPartner || order?.deliveryPartner;
    if (orderPartner?.name) {
      return orderPartner;
    }
    return null;
  }, [trackingSummary, order]);

  // Real coordinates strictly from backend (null if unavailable)
  const customerCoords: TrackingCoordinates | null = useMemo(() => {
    if (
      trackingSummary?.customerLocation?.latitude !== undefined &&
      trackingSummary?.customerLocation?.longitude !== undefined
    ) {
      return parseValidCoordinates(
        trackingSummary.customerLocation.latitude,
        trackingSummary.customerLocation.longitude
      );
    }
    if (order) {
      return extractOrderAddress(order).coordinates;
    }
    return null;
  }, [trackingSummary, order]);

  const storeCoords: TrackingCoordinates | null = useMemo(() => {
    if (
      trackingSummary?.storeLocation?.latitude !== undefined &&
      trackingSummary?.storeLocation?.longitude !== undefined
    ) {
      return parseValidCoordinates(
        trackingSummary.storeLocation.latitude,
        trackingSummary.storeLocation.longitude
      );
    }
    if (order?.store) {
      return parseValidCoordinates(order.store.latitude, order.store.longitude);
    }
    return null;
  }, [trackingSummary, order]);

  const partnerCoords: TrackingCoordinates | null = useMemo(() => {
    if (trackingSummary?.partnerLocation) {
      return trackingSummary.partnerLocation;
    }
    if (partner?.location) {
      return parseValidCoordinates(
        partner.location.latitude,
        partner.location.longitude,
        partner.location.updatedAt || partner.location.timestamp
      );
    }
    return null;
  }, [trackingSummary, partner]);

  const lastLocationUpdatedAt =
    trackingSummary?.lastLocationUpdatedAt ||
    partnerCoords?.updatedAt ||
    partnerCoords?.timestamp ||
    null;

  const distanceRemainingKm = useMemo(() => {
    if (typeof trackingSummary?.distanceRemainingKm === "number") {
      return trackingSummary.distanceRemainingKm;
    }
    if (partnerCoords && customerCoords) {
      return Number(calculateDistanceKm(partnerCoords, customerCoords).toFixed(1));
    }
    return null;
  }, [trackingSummary?.distanceRemainingKm, partnerCoords, customerCoords]);

  const mergedEvents = useMemo(() => {
    if (events && events.length > 0) return events;
    if (trackingSummary?.events && trackingSummary.events.length > 0) {
      return trackingSummary.events;
    }
    if (order?.events && order.events.length > 0) return order.events;
    return [];
  }, [events, trackingSummary?.events, order?.events]);

  const normalizedStatus = normalizeStatusKey(currentStatus);

  return {
    order: order ?? null,
    trackingSummary: trackingSummary ?? null,
    events: mergedEvents,
    currentStatus,
    normalizedStatus,
    isTerminal,
    isDelivered: normalizedStatus === "DELIVERED",
    isCancelled: normalizedStatus === "CANCELLED",
    partner,
    partnerCoords,
    storeCoords,
    storeName:
      trackingSummary?.storeLocation?.name ||
      order?.store?.name ||
      undefined,
    customerCoords,
    routePolyline: trackingSummary?.routePolyline || null,
    lastLocationUpdatedAt,
    distanceRemainingKm,
    etaMinutes: trackingSummary?.orderTiming?.estimatedMinutesRemaining ?? null,
    estimatedDeliveryAt:
      trackingSummary?.estimatedDeliveryAt ||
      order?.estimatedDeliveryAt ||
      order?.estimated_delivery_at ||
      null,
    isLoading: isOrderLoading || (isSummaryLoading && !order),
    isEventsLoading,
    isRefreshing: isSummaryFetching,
    isError: isOrderError,
    error: orderError,
    isPollingActive: Boolean(activeInterval),
    refetchAll,
  };
}
