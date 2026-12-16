"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useAtom } from "jotai";
import { useRouter } from "next/navigation";
import {
  MapPin,
  Search,
  Loader2,
  Check,
  CheckCircle2,
  AlertTriangle,
  Home,
  Briefcase,
  Plus,
  Zap,
  Store,
  Phone,
  X,
  Clock,
  PackageCheck,
  ArrowRight,
  Sparkles,
  Navigation,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  isLocationModalOpenAtom,
  userProfileAtom,
} from "@/stores";
import { DeliveryLocation, PincodeItem } from "@/types/location";
import { CustomerAddress } from "@/types/address";
import { PincodeStoreItem } from "@/types/store";
import {
  useCustomerAddressesQuery,
  useSearchPincodesQuery,
  useStoresByPincodeQuery,
} from "@/queries";
import { QUERY_KEYS } from "@/queries/query-keys";
import { useQueryClient } from "@tanstack/react-query";
import { inventoryService } from "@/lib/api/inventory-service";
import { locationService } from "@/lib/api/location-service";
import { useDebounce } from "@/hooks/use-debounce";
import { useStoreContext } from "@/hooks/use-store-context";
import { toast } from "sonner";
import { AddAddressDialog } from "@/components/checkout/add-address-dialog";

interface SearchedPincodeState {
  pincode: string;
  pincodeId?: string;
  cityName?: string;
  stateName?: string;
}

function getMatchLabel(matchType?: string): string | null {
  if (!matchType) return null;
  if (matchType === "both") return "Nearby & delivers here";
  if (matchType === "service_area") return "Delivers to your area";
  if (matchType === "store_address") return "Located in pincode";
  return null;
}

function getStoreEta(store: PincodeStoreItem): number {
  const eta = Number(
    store.best_delivery?.delivery_time_minutes ??
      store.best_delivery?.estimated_delivery_minutes ??
      store.settings?.preparation_time_minutes ??
      15
  );
  return Number.isFinite(eta) && eta > 0 ? eta : 15;
}

export function LocationModal() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useAtom(isLocationModalOpenAtom);
  const [user] = useAtom(userProfileAtom);
  const {
    browsingStoreName,
    selectedStoreId: activeSelectedStoreId,
    selectedStoreName,
    selectedLocation: currentLocation,
    locationSelected,
    isServiceable: isCurrentServiceable,
    storeResolutionLoading,
    resolutionError,
    resolveAndSelectLocation,
    applyResolvedStoreSelection,
  } = useStoreContext();

  const [viewMode, setViewMode] = useState<"pincode" | "saved">("pincode");
  const [pincodeInput, setPincodeInput] = useState("");
  const [searchedPincode, setSearchedPincode] = useState<SearchedPincodeState | null>(null);
  const [onlyOpenStores, setOnlyOpenStores] = useState(false);
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [isConfirmingStore, setIsConfirmingStore] = useState(false);
  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [selectingSavedId, setSelectingSavedId] = useState<string | null>(null);
  const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);

  const debouncedSearch = useDebounce(pincodeInput.trim(), 280);

  // 1. Search matching pincodes as the user types: GET /api/v1/location/pincodes?search=...
  const {
    data: pincodeSuggestions = [],
    isFetching: isSearchingPincodes,
  } = useSearchPincodesQuery(debouncedSearch);

  // 2. Fetch stores for the searched pincode: POST /api/v1/stores/by-pincode
  const {
    data: storesResult,
    isLoading: isLoadingStores,
    isFetching: isFetchingStores,
    error: storesError,
    refetch: refetchStores,
  } = useStoresByPincodeQuery(
    {
      pincode: searchedPincode?.pincode,
      pincode_id: searchedPincode?.pincodeId,
      only_open: onlyOpenStores ? true : undefined,
    },
    Boolean(searchedPincode?.pincode || searchedPincode?.pincodeId)
  );

  const stores = useMemo(() => storesResult?.stores ?? [], [storesResult]);
  const isBusyFetchingStores = isLoadingStores || isFetchingStores;

  const { data: serverSavedAddresses = [] } = useCustomerAddressesQuery();
  const savedAddresses: CustomerAddress[] = useMemo(() => {
    if (serverSavedAddresses && serverSavedAddresses.length > 0) {
      return serverSavedAddresses;
    }
    if (user?.savedAddresses && user.savedAddresses.length > 0) {
      return user.savedAddresses.map((addr) => ({
        id: addr.id,
        address_type: (addr.type?.toUpperCase() === "WORK" ? "WORK" : "HOME") as any,
        recipient_name: addr.receiverName || user?.name || "Customer",
        recipient_phone: addr.receiverPhone || user?.phone || "",
        address_line_1: addr.addressLine || "",
        address_line_2: addr.area || null,
        landmark: addr.landmark || null,
        area_name: addr.area,
        city_name: addr.city,
        pincode: addr.pincode,
        latitude: addr.coordinates?.latitude ? String(addr.coordinates.latitude) : null,
        longitude: addr.coordinates?.longitude ? String(addr.coordinates.longitude) : null,
        is_default: !!addr.isDefault,
        area_id: addr.areaId || "",
        city_id: addr.cityId || "",
        state_id: addr.stateId || "",
        country_id: addr.countryId || "",
      }));
    }
    return [];
  }, [serverSavedAddresses, user]);

  // Sync initial modal state when opened
  useEffect(() => {
    if (isOpen) {
      setViewMode("pincode");
      if (currentLocation.pincode) {
        setPincodeInput(currentLocation.pincode);
        setSearchedPincode((prev) =>
          prev?.pincode === currentLocation.pincode
            ? prev
            : {
                pincode: currentLocation.pincode,
                pincodeId: currentLocation.pincodeId,
                cityName: currentLocation.city || undefined,
                stateName: currentLocation.state || undefined,
              }
        );
      }
      if (locationSelected && activeSelectedStoreId) {
        setSelectedStoreId(activeSelectedStoreId);
      }
    }
  }, [
    isOpen,
    currentLocation.pincode,
    currentLocation.pincodeId,
    currentLocation.city,
    currentLocation.state,
    locationSelected,
    activeSelectedStoreId,
  ]);

  // Auto-select best store whenever stores list changes
  useEffect(() => {
    if (!stores.length) {
      setSelectedStoreId(null);
      return;
    }
    setSelectedStoreId((prev) => {
      if (prev && stores.some((s) => s.id === prev)) return prev;
      if (locationSelected && activeSelectedStoreId && stores.some((s) => s.id === activeSelectedStoreId)) {
        return activeSelectedStoreId;
      }
      const bestOpen = stores.find(
        (s) => s.is_open !== false && s.is_serviceable !== false
      );
      return bestOpen ? bestOpen.id : stores[0].id;
    });
  }, [stores, locationSelected, activeSelectedStoreId]);

  const selectedStore = useMemo(
    () => stores.find((s) => s.id === selectedStoreId) || null,
    [stores, selectedStoreId]
  );

  // Trigger store search for a given pincode string or suggestion item
  const triggerStoreLookup = useCallback(
    (code: string, meta?: Partial<SearchedPincodeState>) => {
      const clean = code.replace(/\D/g, "").slice(0, 6);
      if (clean.length < 4 && !meta?.pincodeId) return;

      const matchedSuggestion = pincodeSuggestions.find(
        (item) => item.code === clean || item.id === meta?.pincodeId
      );

      setSearchedPincode({
        pincode: clean || matchedSuggestion?.code || "",
        pincodeId: meta?.pincodeId || matchedSuggestion?.id,
        cityName: meta?.cityName || matchedSuggestion?.city_name,
        stateName: meta?.stateName || matchedSuggestion?.state_name,
      });
    },
    [pincodeSuggestions]
  );

  const handlePincodeInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, 6);
    setPincodeInput(digitsOnly);

    // Auto-fetch stores as soon as a complete 6-digit pincode is entered
    if (digitsOnly.length === 6) {
      triggerStoreLookup(digitsOnly);
    } else if (digitsOnly.length === 0) {
      setSearchedPincode(null);
      setSelectedStoreId(null);
    }
  };

  const handleSelectSuggestion = (item: PincodeItem) => {
    const code = (item.code || item.pincode || "").trim();
    setPincodeInput(code);
    triggerStoreLookup(code, {
      pincodeId: item.id,
      cityName: item.city_name,
      stateName: item.state_name,
    });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pincodeInput.trim().length < 4) {
      toast.error("Please enter a valid 6-digit pincode");
      return;
    }
    triggerStoreLookup(pincodeInput);
  };

  // Core workflow: when a store is selected, apply centralized store selection and refresh inventory
  const applySelectedStoreAndFetchInventory = useCallback(
    async (store: PincodeStoreItem, pincodeMeta?: SearchedPincodeState | null) => {
      setIsConfirmingStore(true);
      try {
        const addrObj =
          store.address && typeof store.address === "object" ? store.address : undefined;
        const primaryServiceArea = store.service_areas?.[0];
        const resolvedPincode =
          pincodeMeta?.pincode ||
          storesResult?.pincode?.code ||
          addrObj?.pincode ||
          pincodeInput ||
          currentLocation.pincode ||
          "";
        const resolvedPincodeId =
          pincodeMeta?.pincodeId ||
          storesResult?.pincode?.id ||
          addrObj?.pincode_id ||
          primaryServiceArea?.pincode_id ||
          currentLocation.pincodeId;
        const resolvedArea =
          store.best_delivery?.area_name ||
          primaryServiceArea?.area_name ||
          addrObj?.area_name ||
          (resolvedPincode ? `PIN ${resolvedPincode}` : store.name);
        const resolvedAreaId =
          store.best_delivery?.area_id ||
          primaryServiceArea?.area_id ||
          addrObj?.area_id ||
          undefined;
        const resolvedCity =
          pincodeMeta?.cityName ||
          storesResult?.pincode?.city_name ||
          addrObj?.city_name ||
          currentLocation.city ||
          "";
        const resolvedState =
          pincodeMeta?.stateName ||
          storesResult?.pincode?.state_name ||
          addrObj?.state_name ||
          currentLocation.state ||
          "";
        const etaMinutes = getStoreEta(store);
        const storeServiceable = store.is_serviceable !== false;
        const formattedAddress =
          [resolvedArea, resolvedCity, resolvedState, resolvedPincode]
            .filter(Boolean)
            .join(", ") ||
          store.formatted_address ||
          store.name;

        const lat = Number(store.latitude ?? addrObj?.latitude ?? 0);
        const lng = Number(store.longitude ?? addrObj?.longitude ?? 0);

        if (storeServiceable) {
          inventoryService.clearStoreCache(store.id);
          await queryClient.fetchQuery({
            queryKey: QUERY_KEYS.INVENTORY.STORE_INVENTORY(store.id, { page: 1, limit: 100 }),
            queryFn: () => inventoryService.getStoreInventory(store.id, { page: 1, limit: 100 }),
            staleTime: 1000 * 60 * 2,
          });
        }

        await applyResolvedStoreSelection(
          {
            areaId: resolvedAreaId,
            area: resolvedArea,
            locality: resolvedArea,
            city: resolvedCity,
            state: resolvedState,
            country: "India",
            pincode: resolvedPincode,
            pincodeId: resolvedPincodeId,
            postalCode: resolvedPincode,
            formattedAddress,
            coordinates:
              Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)
                ? { latitude: lat, longitude: lng }
                : currentLocation.coordinates,
            locationSource: "pincode_search",
            storeCode: store.code,
            storeType: store.store_type,
            storeAddress: store.formatted_address || undefined,
            storeDistanceKm: store.best_delivery?.distance_km,
          },
          {
            selectedStoreId: storeServiceable ? store.id : null,
            selectedStoreName: storeServiceable ? store.name : null,
            selectedStoreAddress: store.formatted_address || undefined,
            storeCode: store.code,
            storeType: store.store_type,
            isServiceable: storeServiceable,
            deliveryConfirmed: storeServiceable,
            deliveryEtaMinutes: storeServiceable ? etaMinutes : 0,
            distanceKm: store.best_delivery?.distance_km,
            message: storeServiceable
              ? undefined
              : "Sorry, delivery is not available at this location.",
          }
        );

        if (storeServiceable) {
          toast.success(`Delivering from ${store.name}`);
          setIsOpen(false);
        } else {
          toast.error("Sorry, delivery is not available at this location.");
        }
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || "Could not load store inventory. Please try again.");
      } finally {
        setIsConfirmingStore(false);
      }
    },
    [
      queryClient,
      storesResult,
      pincodeInput,
      currentLocation,
      applyResolvedStoreSelection,
      setIsOpen,
      router,
    ]
  );

  // Detect current GPS coordinates & resolve via POST /api/store/resolve-location
  const handleDetectCurrentLocation = useCallback(() => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      toast.error("Geolocation is not supported by your browser. Search by pincode instead.");
      return;
    }

    setIsDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude, accuracy } = pos.coords;
          const reverse = await locationService.reverseGeocode(latitude, longitude).catch(() => null);
          const address =
            reverse?.fullAddress ||
            [reverse?.locality, reverse?.city, reverse?.state, reverse?.postalCode]
              .filter(Boolean)
              .join(", ") ||
            `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;

          const resolved = await resolveAndSelectLocation({
            latitude,
            longitude,
            address,
            pincode: reverse?.postalCode || undefined,
            location: {
              area: reverse?.locality || reverse?.city || "Current Location",
              locality: reverse?.locality || "",
              city: reverse?.city || "",
              state: reverse?.state || "",
              pincode: reverse?.postalCode || "",
              postalCode: reverse?.postalCode || "",
              formattedAddress: address,
              coordinates: { latitude, longitude },
              accuracy: Math.round(accuracy),
              locationSource: "browser_gps",
            },
          });

          if (resolved.isServiceable) {
            toast.success(
              resolved.selectedStoreName
                ? `Delivering from ${resolved.selectedStoreName}`
                : "Delivery location confirmed!"
            );
            setIsOpen(false);
          } else {
            toast.error("Sorry, delivery is not available at this location.");
          }
          router.refresh();
        } catch (err: any) {
          toast.error(err?.message || "Could not resolve your location. Try searching by pincode.");
        } finally {
          setIsDetectingGps(false);
        }
      },
      () => {
        setIsDetectingGps(false);
        toast.error("Location permission denied. Please enter your pincode.");
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  }, [resolveAndSelectLocation, setIsOpen, router]);

  // Saved address click -> resolve store via POST /api/store/resolve-location
  const handleSelectSavedAddress = async (addr: CustomerAddress) => {
    setSelectingSavedId(addr.id);
    try {
      const lat = Number(addr.latitude) || 0;
      const lng = Number(addr.longitude) || 0;
      const parts = [
        addr.address_line_1,
        addr.address_line_2,
        addr.landmark,
        addr.area_name,
        addr.city_name,
        addr.pincode,
      ].filter(Boolean);
      const fullAddr = parts.join(", ");

      const resolved = await resolveAndSelectLocation({
        latitude: lat !== 0 ? lat : undefined,
        longitude: lng !== 0 ? lng : undefined,
        address: fullAddr,
        pincode: addr.pincode || undefined,
        area_id: addr.area_id || undefined,
        location: {
          id: addr.id,
          areaId: addr.area_id || undefined,
          area: addr.area_name || addr.address_line_2 || addr.city_name || "Saved Address",
          houseNo: addr.address_line_1,
          society: addr.address_line_2 || addr.area_name || "",
          landmark: addr.landmark || "",
          city: addr.city_name || "",
          state: addr.state_name || "",
          pincode: addr.pincode || "",
          postalCode: addr.pincode || "",
          formattedAddress: fullAddr,
          coordinates: { latitude: lat, longitude: lng },
          locationSource: "saved_address",
          addressType: addr.address_type,
          savedAddressId: addr.id,
        },
      });

      if (resolved.isServiceable) {
        setIsOpen(false);
        toast.success(
          resolved.selectedStoreName
            ? `Delivering from ${resolved.selectedStoreName}`
            : `Delivering to ${addr.area_name || addr.city_name || "saved address"}`
        );
      } else {
        toast.error("Sorry, delivery is not available at this location.");
      }
      router.refresh();
    } catch {
      toast.error("Failed to switch to this address. Please try again.");
    } finally {
      setSelectingSavedId(null);
    }
  };

  const tabClass = (active: boolean) =>
    `flex-1 h-9 rounded-xl text-xs font-bold transition-all cursor-pointer ${
      active
        ? "bg-[#0c831f] text-white shadow-sm shadow-emerald-700/25"
        : "text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white"
    }`;

  // Show suggestions dropdown while typing and not yet matching current searched pincode
  const showSuggestions =
    pincodeInput.length >= 2 &&
    pincodeSuggestions.length > 0 &&
    searchedPincode?.pincode !== pincodeInput;

  return (
    <>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="w-[calc(100%-1.5rem)] max-w-lg p-0 gap-0 overflow-hidden border-[var(--border)] bg-[var(--surface)] shadow-2xl shadow-emerald-950/15 rounded-3xl max-h-[90vh] flex flex-col">
          {/* Header */}
          <div className="px-5 pt-5 pb-4 shrink-0 border-b border-[var(--border)] bg-gradient-to-b from-emerald-50/90 to-transparent dark:from-emerald-950/30">
            <div className="flex items-center gap-3 pr-8">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#16a02c] to-[#0c831f] text-white shadow-md shadow-emerald-700/25">
                <MapPin className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-base sm:text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
                  Select delivery location
                </DialogTitle>
                <DialogDescription className="text-xs text-[var(--text-secondary)]">
                  Enter your pincode to find nearby stores &amp; live inventory
                </DialogDescription>
              </div>
            </div>

            {savedAddresses.length > 0 && (
              <div className="mt-3.5 flex gap-1 rounded-2xl bg-neutral-100/90 dark:bg-neutral-800/90 p-1">
                <button
                  type="button"
                  onClick={() => setViewMode("pincode")}
                  className={tabClass(viewMode === "pincode")}
                >
                  Search by Pincode
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("saved")}
                  className={tabClass(viewMode === "saved")}
                >
                  Saved Addresses ({savedAddresses.length})
                </button>
              </div>
            )}
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {viewMode === "pincode" ? (
              <>
                {/* Status summary pill */}
                {locationSelected && !isCurrentServiceable ? (
                  <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-rose-800">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold">
                        {resolutionError || "Sorry, delivery is not available at this location."}
                      </p>
                      <p className="text-[11px] text-rose-700 mt-0.5">
                        {browsingStoreName
                          ? `You are browsing ${browsingStoreName}. Select another serviceable area to order.`
                          : "Please select another serviceable pincode or address."}
                      </p>
                    </div>
                  </div>
                ) : locationSelected && isCurrentServiceable && activeSelectedStoreId && selectedStoreName ? (
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-3.5 py-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0c831f] text-white">
                        <Store className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          Delivering from
                        </p>
                        <p className="truncate text-xs font-extrabold text-neutral-900 dark:text-neutral-100">
                          {selectedStoreName}
                          {currentLocation.pincode ? ` · ${currentLocation.pincode}` : ""}
                        </p>
                      </div>
                    </div>
                    {currentLocation.deliveryEtaMinutes > 0 && (
                      <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-white dark:bg-neutral-900 px-2.5 py-1 text-[11px] font-bold text-[#0c831f] shadow-2xs ring-1 ring-emerald-200/70 dark:ring-emerald-800">
                        <Zap className="h-3 w-3 fill-current" />
                        {currentLocation.deliveryEtaMinutes}m
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5 text-amber-900">
                    <MapPin className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold">
                        Delivery availability is not confirmed yet.
                      </p>
                      <p className="text-[11px] text-amber-800">
                        {browsingStoreName
                          ? `Browsing ${browsingStoreName}. Select your location to check delivery availability.`
                          : "Select your location to check delivery availability."}
                      </p>
                    </div>
                  </div>
                )}

                {/* Use Current GPS Location Button */}
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleDetectCurrentLocation}
                  disabled={isDetectingGps || storeResolutionLoading}
                  className="w-full h-11 rounded-2xl border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50 text-[#0c831f] font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isDetectingGps || storeResolutionLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Checking your location...</span>
                    </>
                  ) : (
                    <>
                      <Navigation className="h-4 w-4" />
                      <span>Use Current Location (GPS)</span>
                    </>
                  )}
                </Button>

                {/* Search by Pincode Input */}
                <div className="space-y-2">
                  <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        autoFocus
                        value={pincodeInput}
                        onChange={handlePincodeInputChange}
                        placeholder="Enter 6-digit pincode (e.g. 380009)"
                        aria-label="Enter delivery pincode"
                        className="h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary,#f8fafc)] dark:bg-neutral-900 pl-10 pr-9 text-sm font-semibold tracking-wide text-[var(--text-primary)] placeholder:font-normal placeholder:tracking-normal placeholder:text-neutral-400 focus:border-[#0c831f] focus:bg-[var(--surface)] focus:outline-none focus:ring-2 focus:ring-[#0c831f]/20 transition-all"
                      />
                      {pincodeInput && (
                        <button
                          type="button"
                          onClick={() => {
                            setPincodeInput("");
                            setSearchedPincode(null);
                            setSelectedStoreId(null);
                          }}
                          aria-label="Clear pincode"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-neutral-400 hover:bg-neutral-200/70 hover:text-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200 transition-colors cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <Button
                      type="submit"
                      disabled={pincodeInput.trim().length < 4 || isBusyFetchingStores}
                      className="h-12 shrink-0 rounded-2xl bg-[#0c831f] hover:bg-[#0a6f1a] px-4 text-xs sm:text-sm font-bold text-white shadow-sm cursor-pointer disabled:opacity-50"
                    >
                      {isBusyFetchingStores ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        "Find Stores"
                      )}
                    </Button>
                  </form>

                  {/* Live Pincode Suggestions from GET /api/v1/location/pincodes?search=... */}
                  {isSearchingPincodes && pincodeInput.length >= 2 && !searchedPincode && (
                    <div className="flex items-center gap-2 px-1 text-xs text-neutral-500">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0c831f]" />
                      Searching matching pincodes...
                    </div>
                  )}

                  {showSuggestions && (
                    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-md divide-y divide-[var(--border)] overflow-hidden">
                      <div className="px-3 py-1.5 bg-neutral-50 dark:bg-neutral-900/70 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                        Matching Pincodes
                      </div>
                      <div className="max-h-40 overflow-y-auto divide-y divide-[var(--border)]">
                        {pincodeSuggestions.map((item) => {
                          const code = item.code || item.pincode || "";
                          const metaText = [item.area_name, item.city_name, item.state_name]
                            .filter(Boolean)
                            .join(", ");
                          return (
                            <button
                              key={item.id || code}
                              type="button"
                              onClick={() => handleSelectSuggestion(item)}
                              className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-emerald-50/70 dark:hover:bg-emerald-950/30 transition-colors cursor-pointer"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="inline-flex items-center justify-center rounded-lg bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 text-xs font-extrabold text-[#0c831f] ring-1 ring-emerald-200/70 dark:ring-emerald-800">
                                  {code}
                                </span>
                                <span className="truncate text-xs font-medium text-[var(--text-secondary)]">
                                  {metaText || "Select pincode"}
                                </span>
                              </div>
                              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Store Results Area */}
                {searchedPincode ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                          {isBusyFetchingStores
                            ? `Searching stores for ${searchedPincode.pincode}...`
                            : stores.length > 0
                            ? `${stores.length} ${stores.length === 1 ? "Store" : "Stores"} for ${searchedPincode.pincode}`
                            : `No stores for ${searchedPincode.pincode}`}
                        </h3>
                        {(searchedPincode.cityName || storesResult?.pincode?.city_name) && (
                          <p className="text-[11px] text-neutral-500 truncate">
                            {[
                              searchedPincode.cityName || storesResult?.pincode?.city_name,
                              searchedPincode.stateName || storesResult?.pincode?.state_name,
                            ]
                              .filter(Boolean)
                              .join(", ")}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setOnlyOpenStores((v) => !v)}
                        className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold border transition-all cursor-pointer ${
                          onlyOpenStores
                            ? "border-[#0c831f] bg-emerald-50 text-[#0c831f] dark:bg-emerald-950/50 dark:text-emerald-300"
                            : "border-[var(--border)] text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
                        }`}
                      >
                        {onlyOpenStores ? "Open only ✓" : "Open only"}
                      </button>
                    </div>

                    {/* Loading Skeletons */}
                    {isBusyFetchingStores ? (
                      <div className="space-y-2.5">
                        {[1, 2].map((idx) => (
                          <div
                            key={idx}
                            className="animate-pulse rounded-2xl border border-[var(--border)] p-4 space-y-2.5"
                          >
                            <div className="flex items-center justify-between">
                              <div className="h-4 w-40 rounded bg-neutral-200 dark:bg-neutral-800" />
                              <div className="h-5 w-16 rounded-full bg-neutral-200 dark:bg-neutral-800" />
                            </div>
                            <div className="h-3 w-3/4 rounded bg-neutral-200 dark:bg-neutral-800" />
                            <div className="h-3 w-1/2 rounded bg-neutral-200 dark:bg-neutral-800" />
                          </div>
                        ))}
                      </div>
                    ) : storesError ? (
                      <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30 p-4 text-center space-y-2">
                        <AlertTriangle className="h-5 w-5 text-rose-500 mx-auto" />
                        <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                          Unable to fetch stores for pincode {searchedPincode.pincode}.
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => refetchStores()}
                          className="h-8 rounded-xl text-xs font-bold"
                        >
                          Try again
                        </Button>
                      </div>
                    ) : stores.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-[var(--border)] bg-neutral-50/70 dark:bg-neutral-900/40 p-6 text-center space-y-2.5">
                        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600">
                          <Store className="h-5 w-5" />
                        </div>
                        <p className="text-sm font-bold text-[var(--text-primary)]">
                          No {onlyOpenStores ? "open " : ""}stores found for {searchedPincode.pincode}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)] max-w-xs mx-auto">
                          {onlyOpenStores
                            ? "Try turning off the 'Open only' filter or enter another nearby pincode."
                            : "We are expanding rapidly! Please try searching another nearby pincode."}
                        </p>
                        {onlyOpenStores && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setOnlyOpenStores(false)}
                            className="h-8 rounded-xl text-xs font-bold"
                          >
                            Show all stores
                          </Button>
                        )}
                      </div>
                    ) : (
                      /* Store Cards List */
                      <div className="space-y-2.5">
                        {stores.map((store) => {
                          const isSelected = selectedStoreId === store.id;
                          const isOpenStore = store.is_open !== false;
                          const isServiceable = store.is_serviceable !== false;
                          const eta = getStoreEta(store);
                          const matchLabel = getMatchLabel(store.match_type);
                          const deliveryFee = store.best_delivery?.delivery_fee;
                          const minOrder =
                            store.best_delivery?.min_order_amount ??
                            store.settings?.minimum_order_amount;
                          const areas = store.service_areas || [];

                          return (
                            <button
                              key={store.id}
                              type="button"
                              onClick={() => setSelectedStoreId(store.id)}
                              className={`w-full text-left rounded-2xl border p-3.5 sm:p-4 transition-all cursor-pointer ${
                                isSelected
                                  ? "border-[#0c831f] bg-emerald-50/70 dark:bg-emerald-950/30 ring-2 ring-[#0c831f]/15 shadow-sm"
                                  : "border-[var(--border)] bg-[var(--surface)] hover:border-emerald-300 dark:hover:border-emerald-800 hover:bg-neutral-50/70 dark:hover:bg-neutral-900/50"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2.5">
                                <div className="flex items-start gap-3 min-w-0">
                                  <div
                                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                                      isSelected
                                        ? "bg-[#0c831f] text-white"
                                        : "bg-emerald-50 dark:bg-emerald-950/60 text-[#0c831f]"
                                    }`}
                                  >
                                    <Store className="h-4.5 w-4.5" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <h4 className="text-sm font-extrabold text-[var(--text-primary)] truncate">
                                        {store.name}
                                      </h4>
                                      <span
                                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                          isOpenStore
                                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
                                            : "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400"
                                        }`}
                                      >
                                        {isOpenStore ? "Open" : "Closed"}
                                      </span>
                                      {!isServiceable && (
                                        <span className="inline-flex items-center rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 px-2 py-0.5 text-[10px] font-bold">
                                          Pickup / Limited
                                        </span>
                                      )}
                                    </div>

                                    {store.formatted_address && (
                                      <p className="mt-1 line-clamp-2 text-xs text-[var(--text-secondary)]">
                                        {store.formatted_address}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                <div className="shrink-0 flex flex-col items-end gap-1.5">
                                  {isSelected ? (
                                    <CheckCircle2 className="h-5 w-5 text-[#0c831f]" />
                                  ) : (
                                    <span className="h-5 w-5 rounded-full border-2 border-neutral-300 dark:border-neutral-700" />
                                  )}
                                  <span className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-neutral-900 px-2 py-0.5 text-[11px] font-bold text-[#0c831f] ring-1 ring-emerald-200/80 dark:ring-emerald-900">
                                    <Clock className="h-3 w-3" />
                                    {eta} mins
                                  </span>
                                </div>
                              </div>

                              {/* Store metadata & service areas */}
                              <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                                {matchLabel && (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-neutral-100 dark:bg-neutral-800 px-2 py-0.5 font-semibold text-neutral-700 dark:text-neutral-300">
                                    <Sparkles className="h-3 w-3 text-[#0c831f]" />
                                    {matchLabel}
                                  </span>
                                )}
                                {store.best_delivery?.is_free_delivery ? (
                                  <span className="rounded-md bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300">
                                    Free delivery
                                  </span>
                                ) : deliveryFee !== undefined &&
                                  deliveryFee !== null &&
                                  Number(deliveryFee) > 0 ? (
                                  <span className="rounded-md bg-neutral-100 dark:bg-neutral-800 px-2 py-0.5 font-medium text-neutral-600 dark:text-neutral-300">
                                    Delivery ₹{Number(deliveryFee)}
                                  </span>
                                ) : null}
                                {minOrder !== undefined &&
                                  minOrder !== null &&
                                  Number(minOrder) > 0 && (
                                    <span className="rounded-md bg-neutral-100 dark:bg-neutral-800 px-2 py-0.5 font-medium text-neutral-600 dark:text-neutral-300">
                                      Min ₹{Number(minOrder)}
                                    </span>
                                  )}
                              </div>

                              {areas.length > 0 && (
                                <div className="mt-2 flex flex-wrap items-center gap-1">
                                  {areas.slice(0, 3).map((a, idx) => (
                                    <span
                                      key={a.id || a.area_id || idx}
                                      className="rounded-full bg-white/90 dark:bg-neutral-800/90 px-2 py-0.5 text-[10px] font-medium text-neutral-600 dark:text-neutral-300 ring-1 ring-black/5 dark:ring-white/10"
                                    >
                                      {a.area_name || "Service area"}
                                    </span>
                                  ))}
                                  {areas.length > 3 && (
                                    <span className="text-[10px] font-semibold text-neutral-400 px-1">
                                      +{areas.length - 3} more
                                    </span>
                                  )}
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  /* Empty initial state before a pincode is searched */
                  <div className="rounded-3xl border border-dashed border-[var(--border)] bg-neutral-50/60 dark:bg-neutral-900/30 p-6 text-center space-y-2.5">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-[#0c831f]">
                      <PackageCheck className="h-6 w-6" />
                    </div>
                    <h4 className="text-sm font-extrabold text-[var(--text-primary)]">
                      Search your pincode to see stores
                    </h4>
                    <p className="text-xs text-[var(--text-secondary)] max-w-xs mx-auto leading-relaxed">
                      Type your 6-digit delivery pincode above to view serviceable stores and load real-time product inventory.
                    </p>
                  </div>
                )}
              </>
            ) : (
              /* Saved Addresses Tab */
              <div className="space-y-2.5">
                {savedAddresses.map((addr) => {
                  const isSelected = currentLocation.id === addr.id;
                  const isWork = addr.address_type === "WORK";
                  const isBusy = selectingSavedId === addr.id;

                  return (
                    <button
                      key={addr.id}
                      type="button"
                      disabled={Boolean(selectingSavedId)}
                      onClick={() => handleSelectSavedAddress(addr)}
                      className={`w-full flex items-start gap-3 rounded-2xl border p-4 text-left shadow-2xs transition-all cursor-pointer disabled:opacity-70 ${
                        isSelected
                          ? "border-[#0c831f] bg-emerald-50/70 dark:bg-emerald-950/30"
                          : "border-[var(--border)] hover:bg-neutral-50 dark:hover:bg-neutral-900"
                      }`}
                    >
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          isSelected
                            ? "bg-[#0c831f] text-white"
                            : "bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300"
                        }`}
                      >
                        {isBusy ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : isWork ? (
                          <Briefcase className="h-4 w-4" />
                        ) : (
                          <Home className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-extrabold text-[var(--text-primary)]">
                            {isWork ? "Work" : "Home"}
                          </span>
                          {addr.is_default && (
                            <span className="rounded-full bg-neutral-100 dark:bg-neutral-800 px-2 py-0.5 text-[10px] font-semibold text-neutral-600 dark:text-neutral-300">
                              Default
                            </span>
                          )}
                          {addr.pincode && (
                            <span className="rounded-full bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 text-[10px] font-bold text-[#0c831f]">
                              {addr.pincode}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs text-[var(--text-secondary)]">
                          {[
                            addr.address_line_1,
                            addr.address_line_2,
                            addr.landmark,
                            addr.city_name,
                            addr.pincode,
                          ]
                            .filter(Boolean)
                            .join(", ")}
                        </p>
                        {(addr.recipient_name || addr.recipient_phone) && (
                          <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-neutral-500">
                            <Phone className="h-3 w-3 shrink-0" />
                            <span className="truncate">
                              {[addr.recipient_name, addr.recipient_phone]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          </p>
                        )}
                      </div>
                      {isSelected && !isBusy && (
                        <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-[#0c831f]" />
                      )}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    setIsAddressModalOpen(true);
                  }}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--border)] bg-neutral-50/50 hover:border-[#0c831f] hover:bg-emerald-50/40 py-3.5 text-xs font-bold text-[#0c831f] transition-all cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add New Delivery Address</span>
                </button>
              </div>
            )}
          </div>

          {/* Sticky Footer */}
          {viewMode === "pincode" && (
            <div className="shrink-0 border-t border-[var(--border)] bg-[var(--surface)] px-5 py-3.5 space-y-1.5">
              <Button
                type="button"
                onClick={() =>
                  selectedStore &&
                  applySelectedStoreAndFetchInventory(selectedStore, searchedPincode)
                }
                disabled={!selectedStore || isConfirmingStore || isBusyFetchingStores}
                className="w-full h-12 rounded-2xl bg-gradient-to-r from-[#0c831f] to-[#16a02c] hover:brightness-95 text-white font-bold text-sm shadow-lg shadow-emerald-700/20 active:scale-[0.99] transition disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                {isConfirmingStore ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading store inventory...
                  </>
                ) : selectedStore ? (
                  <>
                    <Check className="h-4 w-4 stroke-[3]" />
                    Confirm {selectedStore.name}
                  </>
                ) : (
                  <>
                    <Store className="h-4 w-4" />
                    Select a store to continue
                  </>
                )}
              </Button>

              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  setIsAddressModalOpen(true);
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 h-8 rounded-xl text-xs font-semibold text-[#0c831f] hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add house or flat details
              </button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {isAddressModalOpen && (
        <AddAddressDialog
          open={isAddressModalOpen}
          onOpenChange={setIsAddressModalOpen}
          initialCoordinates={
            currentLocation.coordinates?.latitude &&
            currentLocation.coordinates?.longitude &&
            (currentLocation.coordinates.latitude !== 0 ||
              currentLocation.coordinates.longitude !== 0)
              ? currentLocation.coordinates
              : null
          }
          onAddressSaved={() => {
            setIsAddressModalOpen(false);
            setIsOpen(false);
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.USER.ADDRESSES() });
          }}
        />
      )}
    </>
  );
}
