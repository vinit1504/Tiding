"use client";

import { useCallback } from "react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useQueryClient } from "@tanstack/react-query";
import {
  activeStoreIdAtom,
  browsingStoreIdAtom,
  browsingStoreNameAtom,
  deliveryConfirmedAtom,
  deliveryLocationAtom,
  emptyDeliveryLocation,
  hasUserSetLocationAtom,
  initialContextLoadingAtom,
  isServiceableAtom,
  locationSelectedAtom,
  persistentCartAtom,
  selectedStoreIdAtom,
  selectedStoreNameAtom,
  storeResolutionErrorAtom,
  storeResolutionLoadingAtom,
} from "@/stores";
import { QUERY_KEYS } from "@/queries/query-keys";
import { storeService } from "@/lib/api/store-service";
import { catalogService } from "@/lib/api/catalog-service";
import { inventoryService } from "@/lib/api/inventory-service";
import { getStoredAccessToken } from "@/lib/auth/token-storage";
import {
  clearPersistedSelectedLocation,
  setActiveRequestStoreId,
  writePersistedSelectedLocation,
} from "@/lib/location/store-context";
import { DeliveryLocation } from "@/types/location";
import { ResolveStoreLocationPayload, ResolveStoreLocationResponse } from "@/types/store";

export interface SelectLocationInput extends ResolveStoreLocationPayload {
  location: Partial<DeliveryLocation>;
}

export function useStoreContext() {
  const queryClient = useQueryClient();

  const [browsingStoreId, setBrowsingStoreId] = useAtom(browsingStoreIdAtom);
  const [browsingStoreName, setBrowsingStoreName] = useAtom(browsingStoreNameAtom);
  const [selectedStoreId, setSelectedStoreId] = useAtom(selectedStoreIdAtom);
  const [selectedStoreName, setSelectedStoreName] = useAtom(selectedStoreNameAtom);
  const activeStoreId = useAtomValue(activeStoreIdAtom);
  const [selectedLocation, setSelectedLocation] = useAtom(deliveryLocationAtom);
  const [locationSelected, setLocationSelected] = useAtom(locationSelectedAtom);
  const [isServiceable, setIsServiceable] = useAtom(isServiceableAtom);
  const [deliveryConfirmed, setDeliveryConfirmed] = useAtom(deliveryConfirmedAtom);
  const [storeResolutionLoading, setStoreResolutionLoading] = useAtom(storeResolutionLoadingAtom);
  const initialContextLoading = useAtomValue(initialContextLoadingAtom);
  const [resolutionError, setResolutionError] = useAtom(storeResolutionErrorAtom);
  const setHasUserSetLocation = useSetAtom(hasUserSetLocationAtom);
  const setCartItems = useSetAtom(persistentCartAtom);
  const cartItems = useAtomValue(persistentCartAtom);

  const canCheckout =
    locationSelected &&
    isServiceable &&
    deliveryConfirmed &&
    Boolean(selectedStoreId);

  /**
   * Refreshes cart item availability against the resolved store without deleting any items.
   * Unavailable items are kept and marked with maxStock = 0 (OUT_OF_STOCK).
   */
  const refreshCartAvailability = useCallback(
    async (targetStoreId: string | null) => {
      const token = typeof window !== "undefined" ? getStoredAccessToken() : null;
      const isAuthed = Boolean(token && token !== "token_vinit_default");

      if (isAuthed) {
        await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.CART.ALL });
      }

      if (!targetStoreId || cartItems.length === 0) return;

      try {
        const updated = await Promise.all(
          cartItems.map(async (item) => {
            try {
              const prod = await catalogService.getProductByIdOrSlug(
                item.productId || item.slug || item.id,
                targetStoreId,
                item.variantId
              );

              if (!prod) {
                return { ...item, maxStock: 0 };
              }

              const matchedVariant =
                (item.variantId &&
                  prod.variants?.find((v) => v.id === item.variantId)) ||
                prod.selected_variant ||
                prod.default_variant ||
                prod.variants?.[0];

              const avail = matchedVariant
                ? matchedVariant.isAvailable !== false &&
                  matchedVariant.is_in_stock !== false &&
                  (matchedVariant.stock_quantity ?? matchedVariant.stock ?? 0) > 0
                : prod.isAvailable !== false &&
                  prod.is_in_stock !== false &&
                  (prod.stock_quantity ?? prod.stock ?? 0) > 0;

              const stockNum = Number(
                matchedVariant?.stock_quantity ??
                  matchedVariant?.stock ??
                  prod.stock_quantity ??
                  prod.stock ??
                  0
              );

              return {
                ...item,
                maxStock: avail ? Math.max(1, stockNum) : 0,
              };
            } catch {
              return item;
            }
          })
        );

        setCartItems(updated);
      } catch {
        // Ignore transient errors while keeping existing cart items intact
      }
    },
    [cartItems, queryClient, setCartItems]
  );

  const invalidateStoreDependentQueries = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["catalog"] }),
      queryClient.invalidateQueries({ queryKey: ["products"] }),
      queryClient.invalidateQueries({ queryKey: ["inventory"] }),
      queryClient.invalidateQueries({ queryKey: ["store-inventory"] }),
      queryClient.invalidateQueries({ queryKey: ["stores"] }),
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.WISHLISTS.ALL }),
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.CART.ALL }),
    ]);
  }, [queryClient]);

  /**
   * Applies an already-resolved store response to centralized state + localStorage,
   * and refreshes catalog, cart, and wishlist availability.
   */
  const applyResolvedStoreSelection = useCallback(
    async (
      partialLocation: Partial<DeliveryLocation>,
      resolved: ResolveStoreLocationResponse
    ): Promise<ResolveStoreLocationResponse> => {
      const nextServiceable = Boolean(
        resolved.isServiceable && resolved.selectedStoreId
      );
      const nextConfirmed = Boolean(
        nextServiceable && resolved.deliveryConfirmed !== false
      );
      const nextStoreId = nextServiceable ? resolved.selectedStoreId : null;
      const nextStoreName = nextServiceable ? resolved.selectedStoreName : null;

      const mergedLocation: DeliveryLocation = {
        ...emptyDeliveryLocation,
        ...partialLocation,
        formattedAddress:
          partialLocation.formattedAddress ||
          [
            partialLocation.houseNo,
            partialLocation.society,
            partialLocation.area,
            partialLocation.city,
            partialLocation.state,
            partialLocation.pincode,
          ]
            .filter(Boolean)
            .join(", ") ||
          resolved.selectedStoreAddress ||
          "Selected Location",
        area:
          partialLocation.area ||
          partialLocation.locality ||
          partialLocation.city ||
          (partialLocation.pincode ? `PIN ${partialLocation.pincode}` : "Selected Area"),
        city: partialLocation.city || "",
        state: partialLocation.state || "",
        pincode: partialLocation.pincode || "",
        coordinates: partialLocation.coordinates || { latitude: 0, longitude: 0 },
        deliveryEtaMinutes: nextServiceable ? resolved.deliveryEtaMinutes || 12 : 0,
        isServiceable: nextServiceable,
        darkStoreId: nextStoreId || undefined,
        darkStoreName: nextStoreName || undefined,
        storeAddress: resolved.selectedStoreAddress || partialLocation.storeAddress,
        storeCode: resolved.storeCode || partialLocation.storeCode,
        storeType: resolved.storeType || partialLocation.storeType,
        storeDistanceKm: resolved.distanceKm ?? partialLocation.storeDistanceKm,
      };

      setSelectedLocation(mergedLocation);
      setLocationSelected(true);
      setHasUserSetLocation(true);
      setIsServiceable(nextServiceable);
      setDeliveryConfirmed(nextConfirmed);
      setSelectedStoreId(nextStoreId);
      setSelectedStoreName(nextStoreName);
      setResolutionError(
        nextServiceable
          ? null
          : resolved.message || "Sorry, delivery is not available at this location."
      );

      // Active store for browsing remains browsingStoreId if selected location is not serviceable
      const effectiveStore = nextStoreId || browsingStoreId;
      setActiveRequestStoreId(effectiveStore);
      if (effectiveStore) {
        inventoryService.clearStoreCache(effectiveStore);
      }

      writePersistedSelectedLocation({
        ...mergedLocation,
        locationSelected: true,
        deliveryConfirmed: nextConfirmed,
        selectedStoreId: nextStoreId,
      });

      await invalidateStoreDependentQueries();
      await refreshCartAvailability(nextStoreId);

      return resolved;
    },
    [
      browsingStoreId,
      invalidateStoreDependentQueries,
      refreshCartAvailability,
      setDeliveryConfirmed,
      setHasUserSetLocation,
      setIsServiceable,
      setLocationSelected,
      setResolutionError,
      setSelectedLocation,
      setSelectedStoreId,
      setSelectedStoreName,
    ]
  );

  /**
   * Validates location, calls POST /api/store/resolve-location, and updates centralized state.
   */
  const resolveAndSelectLocation = useCallback(
    async (input: SelectLocationInput): Promise<ResolveStoreLocationResponse> => {
      const addressStr =
        input.address ||
        input.location.formattedAddress ||
        [
          input.location.area,
          input.location.city,
          input.location.state,
          input.location.pincode,
        ]
          .filter(Boolean)
          .join(", ");

      const hasCoords =
        typeof input.latitude === "number" &&
        typeof input.longitude === "number" &&
        Number.isFinite(input.latitude) &&
        Number.isFinite(input.longitude) &&
        (input.latitude !== 0 || input.longitude !== 0);

      if (!hasCoords && !addressStr && !input.pincode && !input.pincode_id && !input.area_id) {
        throw new Error("Please select a valid delivery location");
      }

      setStoreResolutionLoading(true);
      setResolutionError(null);
      try {
        const resolved = await storeService.resolveLocation({
          latitude: hasCoords ? input.latitude : undefined,
          longitude: hasCoords ? input.longitude : undefined,
          address: addressStr || undefined,
          pincode: input.pincode || input.location.pincode || undefined,
          pincode_id: input.pincode_id || input.location.pincodeId || undefined,
          area_id: input.area_id || input.location.areaId || undefined,
        });

        await applyResolvedStoreSelection(
          {
            ...input.location,
            formattedAddress: input.location.formattedAddress || addressStr,
            coordinates: hasCoords
              ? { latitude: input.latitude!, longitude: input.longitude! }
              : input.location.coordinates,
          },
          resolved
        );

        return resolved;
      } catch (err: any) {
        const msg = err?.message || "Failed to resolve delivery store for this location.";
        setResolutionError(msg);
        throw err;
      } finally {
        setStoreResolutionLoading(false);
      }
    },
    [applyResolvedStoreSelection, setResolutionError, setStoreResolutionLoading]
  );

  const clearSelectedLocation = useCallback(async () => {
    clearPersistedSelectedLocation();
    setSelectedLocation(emptyDeliveryLocation);
    setLocationSelected(false);
    setHasUserSetLocation(false);
    setIsServiceable(false);
    setDeliveryConfirmed(false);
    setSelectedStoreId(null);
    setSelectedStoreName(null);
    setResolutionError(null);
    setActiveRequestStoreId(browsingStoreId);
    await invalidateStoreDependentQueries();
  }, [
    browsingStoreId,
    invalidateStoreDependentQueries,
    setDeliveryConfirmed,
    setHasUserSetLocation,
    setIsServiceable,
    setLocationSelected,
    setResolutionError,
    setSelectedLocation,
    setSelectedStoreId,
    setSelectedStoreName,
  ]);

  return {
    browsingStoreId,
    browsingStoreName,
    setBrowsingStoreId,
    setBrowsingStoreName,
    selectedStoreId,
    selectedStoreName,
    activeStoreId,
    selectedLocation,
    locationSelected,
    isServiceable,
    deliveryConfirmed,
    storeResolutionLoading,
    initialContextLoading,
    resolutionError,
    canCheckout,
    resolveAndSelectLocation,
    applyResolvedStoreSelection,
    clearSelectedLocation,
    refreshCartAvailability,
  };
}
