"use client";

import { useCallback } from "react";
import { useAtom, useAtomValue } from "jotai";
import { useQueryClient } from "@tanstack/react-query";
import {
  activeStoreIdAtom,
  isLocatingStoreAtom,
  hasUserSetLocationAtom,
  persistentLocationAtom,
} from "@/stores";
import { DeliveryLocation, GeoCoordinates } from "@/types/location";
import { resolveDeliveryStoreApi } from "@/queries/location/use-geocode-query";
import { useStoreContext } from "@/hooks/use-store-context";
import { toast } from "sonner";

export interface ServingStore {
  storeId: string;
  storeName: string;
  deliveryTimeMinutes: number;
  deliveryFee: number;
  isServiceable: boolean;
  storeAddress?: string;
  distanceKm?: number;
}

export function useLocationStore() {
  const queryClient = useQueryClient();
  const [currentLocation, setCurrentLocation] = useAtom(persistentLocationAtom);
  const [isLocating, setIsLocating] = useAtom(isLocatingStoreAtom);
  const [, setHasUserSetLocation] = useAtom(hasUserSetLocationAtom);
  const activeStoreId = useAtomValue(activeStoreIdAtom);
  const {
    browsingStoreName,
    selectedStoreId,
    selectedStoreName,
    locationSelected,
    isServiceable,
    deliveryConfirmed,
    resolveAndSelectLocation,
  } = useStoreContext();

  const selectedAddress = {
    id: currentLocation.id,
    houseNo: currentLocation.houseNo || "",
    society: currentLocation.society || currentLocation.area || "",
    area: currentLocation.area,
    city: currentLocation.city,
    state: currentLocation.state,
    pincode: currentLocation.pincode,
    formattedAddress: currentLocation.formattedAddress,
    coordinates: currentLocation.coordinates,
  };

  const servingStore: ServingStore = {
    storeId: selectedStoreId || activeStoreId || "",
    storeName:
      (locationSelected && isServiceable ? selectedStoreName : browsingStoreName) ||
      currentLocation.darkStoreName ||
      "Default Store",
    deliveryTimeMinutes:
      locationSelected && isServiceable ? currentLocation.deliveryEtaMinutes || 12 : 0,
    deliveryFee: 0,
    isServiceable: locationSelected && isServiceable && deliveryConfirmed,
    storeAddress: currentLocation.storeAddress,
    distanceKm: currentLocation.storeDistanceKm,
  };

  /**
   * Set delivery address and invalidate product catalog caches so store inventory live-reloads
   */
  const setDeliveryAddress = useCallback(
    (newLocation: DeliveryLocation) => {
      const prevStoreId = currentLocation.darkStoreId;
      setCurrentLocation(newLocation);
      setHasUserSetLocation(true);

      // If dark store changed, invalidate catalog and inventory queries
      if (newLocation.darkStoreId && newLocation.darkStoreId !== prevStoreId) {
        queryClient.invalidateQueries({ queryKey: ["products"] });
        queryClient.invalidateQueries({ queryKey: ["inventory"] });
        queryClient.invalidateQueries({ queryKey: ["store-inventory"] });
        queryClient.invalidateQueries({ queryKey: ["catalog"] });
        queryClient.invalidateQueries({ queryKey: ["stores"] });
      }
    },
    [currentLocation.darkStoreId, setCurrentLocation, setHasUserSetLocation, queryClient]
  );

  /**
   * Resolve dark store by pincode, pincode_id, area ID, or GPS coordinates
   */
  const resolveServingStore = useCallback(
    async (params: {
      pincode?: string;
      pincodeId?: string;
      areaId?: string;
      coordinates?: GeoCoordinates;
    }) => {
      setIsLocating(true);
      try {
        let resolvedStore: any = null;

        if (params.pincode || params.pincodeId) {
          resolvedStore = await resolveDeliveryStoreApi({
            pincode: params.pincode,
            pincode_id: params.pincodeId,
          });
        }

        if (!resolvedStore && params.areaId) {
          try {
            const { locationService } = await import("@/services/location-service");
            const res = await locationService.resolveStoreByArea(params.areaId);
            if (res) {
              resolvedStore = {
                storeId: res.storeId,
                storeName: res.storeName,
                storeAddress: res.storeAddress,
                deliveryEtaMinutes: res.deliveryEtaMinutes || 10,
                isServiceable: res.isServiceable,
                distanceKm: (res as any).distanceKm,
              };
            }
          } catch (err) {
            console.warn("Resolve store by area error:", err);
          }
        }

        if (!resolvedStore && params.coordinates) {
          const resolved = await resolveAndSelectLocation({
            latitude: params.coordinates.latitude,
            longitude: params.coordinates.longitude,
            location: currentLocation,
          });
          return {
            ...currentLocation,
            darkStoreId: resolved.selectedStoreId || undefined,
            darkStoreName: resolved.selectedStoreName || undefined,
            isServiceable: resolved.isServiceable,
            deliveryEtaMinutes: resolved.deliveryEtaMinutes,
          };
        }

        if (resolvedStore) {
          const updatedLocation: DeliveryLocation = {
            ...currentLocation,
            darkStoreId: resolvedStore.storeId || currentLocation.darkStoreId,
            darkStoreName: resolvedStore.storeName || currentLocation.darkStoreName,
            storeAddress: resolvedStore.storeAddress || currentLocation.storeAddress,
            deliveryEtaMinutes: resolvedStore.deliveryEtaMinutes || currentLocation.deliveryEtaMinutes,
            isServiceable: resolvedStore.isServiceable,
            storeDistanceKm: resolvedStore.distanceKm || currentLocation.storeDistanceKm,
          };

          setDeliveryAddress(updatedLocation);
          return updatedLocation;
        }

        return currentLocation;
      } catch (err: any) {
        console.warn("resolveServingStore notice:", err?.message || err);
        toast.error("Failed to resolve nearby store. Using default delivery zone.");
        return currentLocation;
      } finally {
        setIsLocating(false);
      }
    },
    [currentLocation, setDeliveryAddress, setIsLocating]
  );

  return {
    selectedAddress,
    servingStore,
    isLocating,
    setDeliveryAddress,
    resolveServingStore,
    rawLocation: currentLocation,
  };
}
