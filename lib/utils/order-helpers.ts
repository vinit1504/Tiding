import {
  BackendOrder,
  OrderTrackingEvent,
  OrderTrackingSummary,
  TrackingCoordinates,
  TrackingDeliveryPartner,
} from "@/types/order";

export const TERMINAL_ORDER_STATUSES = new Set([
  "DELIVERED",
  "CANCELLED",
  "RETURNED",
  "COMPLETED",
]);

export const CANCELLABLE_ORDER_STATUSES = new Set([
  "PENDING",
  "PLACED",
  "CONFIRMED",
]);

export function normalizeStatusKey(status?: string | null): string {
  return (status || "").trim().toUpperCase().replace(/[\s-]+/g, "_");
}

export function isTerminalOrderStatus(status?: string | null): boolean {
  return TERMINAL_ORDER_STATUSES.has(normalizeStatusKey(status));
}

export function isOrderCancellable(order?: BackendOrder | null): boolean {
  if (!order) return false;
  if (typeof order.isCancellable === "boolean") return order.isCancellable;
  if (typeof order.is_cancellable === "boolean") return order.is_cancellable;
  return CANCELLABLE_ORDER_STATUSES.has(normalizeStatusKey(order.status));
}

export function maskPhoneNumber(phone?: string | null): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return "••••";
  const last4 = digits.slice(-4);
  if (digits.length === 12 && digits.startsWith("91")) {
    return `+91 ••••• •${last4}`;
  }
  return `+91 ••••• •${last4}`;
}

export function parseValidCoordinates(
  rawLat: unknown,
  rawLng: unknown,
  updatedAt?: string
): TrackingCoordinates | null {
  const lat = Number(rawLat);
  const lng = Number(rawLng);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    (lat === 0 && lng === 0) ||
    Math.abs(lat) > 90 ||
    Math.abs(lng) > 180
  ) {
    return null;
  }
  return {
    latitude: lat,
    longitude: lng,
    ...(updatedAt ? { updatedAt } : {}),
  };
}

export function normalizeTrackingSummary(
  raw: any,
  orderId: string
): OrderTrackingSummary | null {
  if (!raw || typeof raw !== "object") return null;
  const root = raw.data !== undefined ? raw.data : raw;
  if (!root || typeof root !== "object") return null;

  const rawPartner =
    root.assignedPartner ||
    root.assigned_partner ||
    root.deliveryPartner ||
    root.delivery_partner ||
    root.partner ||
    root.rider ||
    null;

  const partnerLocRaw =
    root.partnerLocation ||
    root.partner_location ||
    root.riderLocation ||
    root.rider_location ||
    root.currentLocation ||
    root.current_location ||
    rawPartner?.location ||
    rawPartner?.currentLocation ||
    rawPartner?.current_location ||
    null;

  const partnerCoords = partnerLocRaw
    ? parseValidCoordinates(
        partnerLocRaw.latitude ?? partnerLocRaw.lat,
        partnerLocRaw.longitude ?? partnerLocRaw.lng ?? partnerLocRaw.lon,
        partnerLocRaw.updatedAt ||
          partnerLocRaw.updated_at ||
          partnerLocRaw.timestamp ||
          root.lastLocationUpdatedAt ||
          root.last_location_updated_at
      )
    : rawPartner
    ? parseValidCoordinates(
        rawPartner.latitude ?? rawPartner.lat,
        rawPartner.longitude ?? rawPartner.lng,
        rawPartner.updatedAt || rawPartner.updated_at
      )
    : null;

  const partner: TrackingDeliveryPartner | null = rawPartner?.name
    ? {
        id: rawPartner.id ? String(rawPartner.id) : undefined,
        name: String(rawPartner.name),
        phone: rawPartner.phone || rawPartner.contactPhone || rawPartner.mobile || undefined,
        maskedPhone:
          rawPartner.maskedPhone ||
          rawPartner.masked_phone ||
          (rawPartner.phone ? maskPhoneNumber(String(rawPartner.phone)) : undefined),
        photoUrl:
          rawPartner.photoUrl ||
          rawPartner.photo_url ||
          rawPartner.photo ||
          rawPartner.avatarUrl ||
          rawPartner.avatar_url ||
          undefined,
        vehicleType: rawPartner.vehicleType || rawPartner.vehicle_type || undefined,
        vehicleNumber:
          rawPartner.vehicleNumber ||
          rawPartner.vehicle_number ||
          rawPartner.vehiclePlate ||
          undefined,
        vehicleDetails:
          rawPartner.vehicleDetails ||
          rawPartner.vehicle_details ||
          [
            rawPartner.vehicleType || rawPartner.vehicle_type,
            rawPartner.vehicleNumber || rawPartner.vehicle_number,
          ]
            .filter(Boolean)
            .join(" • ") ||
          undefined,
        rating:
          rawPartner.rating !== undefined && !Number.isNaN(Number(rawPartner.rating))
            ? Number(rawPartner.rating)
            : undefined,
        location: partnerCoords,
      }
    : null;

  const storeRaw = root.storeLocation || root.store_location || root.store || null;
  const storeParsed = storeRaw
    ? parseValidCoordinates(
        storeRaw.latitude ?? storeRaw.lat,
        storeRaw.longitude ?? storeRaw.lng
      )
    : null;

  const customerRaw =
    root.customerLocation ||
    root.customer_location ||
    root.destinationLocation ||
    root.destination ||
    root.shippingAddress?.coordinates ||
    root.shipping_address?.coordinates ||
    root.shippingAddress ||
    root.shipping_address ||
    null;

  const customerParsed = customerRaw
    ? parseValidCoordinates(
        customerRaw.latitude ?? customerRaw.lat,
        customerRaw.longitude ?? customerRaw.lng
      )
    : null;

  const rawPolyline = root.routePolyline || root.route_polyline || root.route || null;
  const routePolyline: Array<[number, number]> | null = Array.isArray(rawPolyline)
    ? rawPolyline
        .map((pt: any): [number, number] | null => {
          if (Array.isArray(pt) && pt.length >= 2) {
            const c = parseValidCoordinates(pt[0], pt[1]);
            return c ? [c.latitude, c.longitude] : null;
          }
          if (pt && typeof pt === "object") {
            const c = parseValidCoordinates(pt.latitude ?? pt.lat, pt.longitude ?? pt.lng);
            return c ? [c.latitude, c.longitude] : null;
          }
          return null;
        })
        .filter((x): x is [number, number] => x !== null)
    : null;

  const lastLocationUpdatedAt =
    root.lastLocationUpdatedAt ||
    root.last_location_updated_at ||
    partnerCoords?.updatedAt ||
    null;

  const etaRaw =
    root.orderTiming?.estimatedMinutesRemaining ??
    root.estimatedMinutesRemaining ??
    root.estimated_minutes_remaining ??
    root.etaMinutes ??
    root.eta_minutes;

  const distanceRaw =
    root.distanceRemainingKm ??
    root.distance_remaining_km ??
    root.distanceKm ??
    root.distance_km;

  return {
    orderId: String(root.orderId || root.order_id || root.id || orderId),
    orderNumber: root.orderNumber || root.order_number || undefined,
    status: root.status || "PENDING",
    paymentStatus: root.paymentStatus || root.payment_status || undefined,
    paymentMethod: root.paymentMethod || root.payment_method || undefined,
    estimatedDeliveryAt:
      root.estimatedDeliveryAt || root.estimated_delivery_at || null,
    orderTiming: {
      estimatedMinutesRemaining:
        etaRaw !== undefined && etaRaw !== null && !Number.isNaN(Number(etaRaw))
          ? Number(etaRaw)
          : undefined,
      placedAt: root.orderTiming?.placedAt || root.placedAt || root.placed_at,
      deliveredAt:
        root.orderTiming?.deliveredAt || root.deliveredAt || root.delivered_at,
    },
    assignedPartner: partner,
    partnerLocation: partnerCoords,
    storeLocation: storeParsed
      ? {
          name: storeRaw?.name || storeRaw?.storeName || root.storeName || "Dark Store",
          address: storeRaw?.address || storeRaw?.formattedAddress,
          latitude: storeParsed.latitude,
          longitude: storeParsed.longitude,
        }
      : storeRaw?.name
      ? { name: storeRaw.name, address: storeRaw.address }
      : null,
    customerLocation: customerParsed
      ? {
          address:
            customerRaw?.address ||
            customerRaw?.formattedAddress ||
            customerRaw?.addressLine1,
          latitude: customerParsed.latitude,
          longitude: customerParsed.longitude,
        }
      : null,
    routePolyline: routePolyline && routePolyline.length >= 2 ? routePolyline : null,
    lastLocationUpdatedAt,
    distanceRemainingKm:
      distanceRaw !== undefined &&
      distanceRaw !== null &&
      !Number.isNaN(Number(distanceRaw))
        ? Number(distanceRaw)
        : null,
    isCancellable:
      typeof root.isCancellable === "boolean"
        ? root.isCancellable
        : typeof root.is_cancellable === "boolean"
        ? root.is_cancellable
        : undefined,
    supportedStatuses: Array.isArray(root.supportedStatuses || root.supported_statuses)
      ? (root.supportedStatuses || root.supported_statuses).map((s: unknown) =>
          String(s)
        )
      : undefined,
    events: Array.isArray(root.events) ? (root.events as OrderTrackingEvent[]) : undefined,
    raw: root,
  };
}

export function extractOrderFinancials(order: BackendOrder) {
  const grandTotal = Number(
    order.grandTotal ??
      order.grand_total ??
      order.totalAmount ??
      order.total_amount ??
      order.amount ??
      order.subtotal ??
      0
  );
  const subtotal = Number(order.subtotal ?? grandTotal);
  const discountTotal = Number(order.discountTotal ?? order.discount_total ?? 0);
  const couponDiscount = Number(order.couponDiscount ?? order.coupon_discount ?? 0);
  const shippingTotal = Number(order.shippingTotal ?? order.shipping_total ?? 0);
  const handlingFee = Number(order.handlingFee ?? order.handling_fee ?? 0);
  const taxTotal = Number(order.taxTotal ?? order.tax_total ?? 0);
  const couponCode = order.couponCode || order.coupon_code || null;

  return {
    subtotal,
    discountTotal,
    couponDiscount,
    couponCode,
    shippingTotal,
    handlingFee,
    taxTotal,
    grandTotal,
  };
}

export function extractOrderAddress(order: BackendOrder) {
  const addr =
    order.shippingAddress ||
    order.shipping_address ||
    order.billingAddress ||
    order.billing_address ||
    null;

  const recipientName =
    addr?.recipientName ||
    addr?.recipient_name ||
    addr?.fullName ||
    addr?.full_name ||
    addr?.receiverName ||
    addr?.name ||
    "";

  const recipientPhone =
    addr?.phone ||
    addr?.recipientPhone ||
    addr?.recipient_phone ||
    addr?.receiverPhone ||
    addr?.contactPhone ||
    addr?.contact_phone ||
    "";

  const addressLine1 =
    addr?.addressLine1 || addr?.address_line_1 || addr?.address_line1 || addr?.address || "";
  const addressLine2 = addr?.addressLine2 || addr?.address_line_2 || addr?.address_line2 || "";
  const landmark = addr?.landmark || addr?.area || "";
  const city = addr?.city || addr?.city_name || "";
  const state = addr?.state || addr?.state_name || "";
  const pincode = addr?.pincode || addr?.postalCode || addr?.postal_code || "";

  const fullAddress =
    addr?.formattedAddress ||
    addr?.formatted_address ||
    [addressLine1, addressLine2, landmark, city, state, pincode]
      .filter(Boolean)
      .join(", ") ||
    "Delivery Address";

  const coords = parseValidCoordinates(
    addr?.coordinates?.latitude ?? addr?.latitude ?? addr?.lat,
    addr?.coordinates?.longitude ?? addr?.longitude ?? addr?.lng
  );

  return {
    recipientName,
    recipientPhone,
    addressLine1,
    addressLine2,
    landmark,
    city,
    state,
    pincode,
    fullAddress,
    coordinates: coords,
    addressType: addr?.addressType || addr?.address_type || "HOME",
  };
}

export function formatPaymentMethodLabel(method?: string | null): string {
  const m = (method || "").trim().toUpperCase();
  switch (m) {
    case "UPI":
      return "UPI";
    case "CREDIT_CARD":
      return "Credit Card";
    case "DEBIT_CARD":
      return "Debit Card";
    case "CARD":
      return "Credit / Debit Card";
    case "NETBANKING":
      return "Net Banking";
    case "WALLET":
      return "Wallet";
    case "RAZORPAY":
      return "Online Payment (Razorpay)";
    case "COD":
      return "Cash on Delivery";
    default:
      return method || "Online Payment";
  }
}

export function formatPaymentStatusLabel(status?: string | null): {
  label: string;
  tone: "paid" | "pending" | "failed" | "refunded";
} {
  const s = (status || "").trim().toUpperCase();
  if (s === "PAID" || s === "COMPLETED" || s === "CAPTURED" || s === "SUCCESS") {
    return { label: "Paid", tone: "paid" };
  }
  if (s === "REFUNDED") {
    return { label: "Refunded", tone: "refunded" };
  }
  if (s === "FAILED" || s === "CANCELLED") {
    return { label: "Failed", tone: "failed" };
  }
  return { label: "Pending", tone: "pending" };
}

export function calculateDistanceKm(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number }
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);

  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
