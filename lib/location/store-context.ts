import { DeliveryLocation } from "@/types/location";

export const DELIVERY_LOCATION_STORAGE_KEY = "tiding_delivery_location";
export const CUSTOMER_LOCATION_STORAGE_KEY = "tiding_customer_location";

export interface PersistedSelectedLocation extends DeliveryLocation {
  locationSelected: boolean;
  deliveryConfirmed?: boolean;
  selectedStoreId?: string | null;
}

// In-memory active store ID for outgoing API headers (selectedStoreId if serviceable, else browsingStoreId).
// Never persisted as a confirmed delivery store when browsing-only.
let activeRequestStoreId: string | null = null;

export function setActiveRequestStoreId(storeId: string | null): void {
  activeRequestStoreId = storeId && storeId.trim() ? storeId.trim() : null;
}

export function getActiveRequestStoreId(): string | null {
  return activeRequestStoreId;
}

/**
 * Safely reads a previously user-selected location from localStorage (SSR-safe).
 * Never treats browsing-only/unconfirmed fallback records as a confirmed delivery selection.
 */
export function readPersistedSelectedLocation(): PersistedSelectedLocation | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(DELIVERY_LOCATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedSelectedLocation> | null;
    if (!parsed || typeof parsed !== "object") return null;

    // Require explicit user selection marker OR meaningful address/coordinates
    const hasCoords =
      typeof parsed.coordinates?.latitude === "number" &&
      typeof parsed.coordinates?.longitude === "number" &&
      (parsed.coordinates.latitude !== 0 || parsed.coordinates.longitude !== 0);
    const hasAddress = Boolean(
      parsed.formattedAddress?.trim() ||
        parsed.pincode?.trim() ||
        parsed.area?.trim()
    );

    if (parsed.locationSelected === false) return null;
    if (!hasCoords && !hasAddress && parsed.locationSelected !== true) return null;

    return {
      area: parsed.area || "",
      society: parsed.society || "",
      houseNo: parsed.houseNo || "",
      landmark: parsed.landmark || "",
      formattedAddress: parsed.formattedAddress || "",
      city: parsed.city || "",
      state: parsed.state || "",
      pincode: parsed.pincode || "",
      pincodeId: parsed.pincodeId,
      areaId: parsed.areaId,
      coordinates: parsed.coordinates || { latitude: 0, longitude: 0 },
      deliveryEtaMinutes: Number(parsed.deliveryEtaMinutes || 0),
      isServiceable: Boolean(parsed.isServiceable),
      darkStoreId: parsed.darkStoreId,
      darkStoreName: parsed.darkStoreName,
      storeAddress: parsed.storeAddress,
      storeCode: parsed.storeCode,
      storeType: parsed.storeType,
      storeDistanceKm: parsed.storeDistanceKm,
      locationSource: parsed.locationSource,
      addressType: parsed.addressType,
      savedAddressId: parsed.savedAddressId,
      id: parsed.id,
      locationSelected: true,
      deliveryConfirmed: Boolean(parsed.deliveryConfirmed ?? parsed.isServiceable),
      selectedStoreId: parsed.selectedStoreId ?? (parsed.isServiceable ? parsed.darkStoreId ?? null : null),
    };
  } catch {
    return null;
  }
}

/**
 * Persists user-selected delivery location to localStorage (client-only).
 * Never persists browsingStoreId when location is not serviceable or not selected.
 */
export function writePersistedSelectedLocation(
  location: PersistedSelectedLocation
): void {
  if (typeof window === "undefined") return;
  if (location.locationSelected === false) return;
  try {
    const safeLocation: PersistedSelectedLocation = {
      ...location,
      locationSelected: true,
      selectedStoreId: location.isServiceable ? location.selectedStoreId ?? null : null,
      darkStoreId: location.isServiceable ? location.darkStoreId : undefined,
      deliveryConfirmed: Boolean(location.deliveryConfirmed && location.isServiceable),
    };

    localStorage.setItem(
      DELIVERY_LOCATION_STORAGE_KEY,
      JSON.stringify(safeLocation)
    );

    if (safeLocation.isServiceable && safeLocation.selectedStoreId) {
      document.cookie = `tiding_store_id=${encodeURIComponent(
        safeLocation.selectedStoreId
      )}; path=/; max-age=31536000; SameSite=Lax`;
    } else {
      document.cookie = "tiding_store_id=; path=/; max-age=0; SameSite=Lax";
    }
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function clearPersistedSelectedLocation(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(DELIVERY_LOCATION_STORAGE_KEY);
    localStorage.removeItem(CUSTOMER_LOCATION_STORAGE_KEY);
    document.cookie = "tiding_store_id=; path=/; max-age=0; SameSite=Lax";
  } catch {
    // Ignore errors
  }
}
