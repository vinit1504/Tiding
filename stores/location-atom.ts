import { atom } from "jotai";
import { DeliveryLocation } from "@/types/location";
import {
  setActiveRequestStoreId,
  writePersistedSelectedLocation,
} from "@/lib/location/store-context";

export const emptyDeliveryLocation: DeliveryLocation = {
  area: "",
  society: "",
  houseNo: "",
  landmark: "",
  formattedAddress: "",
  city: "",
  state: "",
  pincode: "",
  coordinates: { latitude: 0, longitude: 0 },
  deliveryEtaMinutes: 0,
  isServiceable: false,
};

// Configured default browsing store (from GET /store/initial-context).
// Strictly for initial browsing and fallback browsing when selected location is non-serviceable.
export const browsingStoreIdAtom = atom<string | null>(null);
export const browsingStoreNameAtom = atom<string | null>(null);

// Actual delivery-capable store resolved for user-selected location (never equals browsingStoreId unless backend returns it for that location).
export const selectedStoreIdAtom = atom<string | null>(null);
export const selectedStoreNameAtom = atom<string | null>(null);

// Explicit selection & serviceability flags
export const locationSelectedAtom = atom<boolean>(false);
export const isServiceableAtom = atom<boolean>(false);
export const deliveryConfirmedAtom = atom<boolean>(false);
export const storeResolutionLoadingAtom = atom<boolean>(false);
export const initialContextLoadingAtom = atom<boolean>(true);
export const storeResolutionErrorAtom = atom<string | null>(null);

// Effective store ID used for product catalog & availability queries:
// selectedStoreId when location is selected & serviceable, otherwise browsingStoreId.
export const activeStoreIdAtom = atom<string | null>((get) => {
  const selectedId = get(selectedStoreIdAtom);
  const locationSelected = get(locationSelectedAtom);
  const isServiceable = get(isServiceableAtom);
  if (locationSelected && isServiceable && selectedId) {
    return selectedId;
  }
  return get(browsingStoreIdAtom);
});

// Server-safe initial location for SSR and initial hydration parity
export const deliveryLocationAtom = atom<DeliveryLocation>(emptyDeliveryLocation);

// Persistent location setter atom (writes only confirmed/selected location)
export const persistentLocationAtom = atom(
  (get) => get(deliveryLocationAtom),
  (get, set, newLocation: DeliveryLocation) => {
    set(deliveryLocationAtom, newLocation);
    const isServiceable = Boolean(newLocation.isServiceable && newLocation.darkStoreId);
    const selectedStoreId = isServiceable ? newLocation.darkStoreId || null : null;

    set(locationSelectedAtom, true);
    set(hasUserSetLocationAtom, true);
    set(isServiceableAtom, isServiceable);
    set(deliveryConfirmedAtom, isServiceable);
    set(selectedStoreIdAtom, selectedStoreId);
    set(selectedStoreNameAtom, isServiceable ? newLocation.darkStoreName || null : null);

    setActiveRequestStoreId(selectedStoreId || get(browsingStoreIdAtom));

    writePersistedSelectedLocation({
      ...newLocation,
      locationSelected: true,
      deliveryConfirmed: isServiceable,
      selectedStoreId,
    });
  }
);

// Boolean flag tracking if user has selected a delivery location
export const hasUserSetLocationAtom = atom<boolean>(false);

// Boolean loading indicator during dark store resolution
export const isLocatingStoreAtom = atom<boolean>(false);

// Active dark store handling fee resolved dynamically from store settings
export const storeHandlingFeeAtom = atom<number | null>(null);
