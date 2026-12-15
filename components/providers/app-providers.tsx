"use client";

import React, { useEffect, useRef } from "react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import {
  deliveryLocationAtom,
  hasUserSetLocationAtom,
  browsingStoreIdAtom,
  browsingStoreNameAtom,
  selectedStoreIdAtom,
  selectedStoreNameAtom,
  activeStoreIdAtom,
  locationSelectedAtom,
  isServiceableAtom,
  deliveryConfirmedAtom,
  storeResolutionLoadingAtom,
  initialContextLoadingAtom,
  storeResolutionErrorAtom,
  cartItemsAtom,
  savedForLaterItemsAtom,
  userProfileAtom,
  authSessionAtom,
  deduplicateCartItems,
  storeHandlingFeeAtom,
  activeOrderAtom,
  guestWishlistIdsAtom,
} from "@/stores";
import { TanStackQueryProvider } from "./query-client-provider";
import { ThemeProvider } from "./theme-provider";
import { JotaiClientProvider } from "./jotai-provider";
import { Toaster } from "sonner";
import { useMyCartQuery } from "@/queries/cart/use-cart-mutations";
import { useMeQuery } from "@/queries/auth/use-me-query";
import {
  useInitialStoreContextQuery,
  useStoreDetailsQuery,
} from "@/queries/store/use-store-queries";
import { useStoreInventoryQuery } from "@/queries/inventory/use-store-inventory-query";
import { useWishlistIdsQuery } from "@/queries/wishlist/use-wishlist-queries";
import {
  GUEST_WISHLIST_STORAGE_KEY,
  readGuestWishlist,
} from "@/lib/wishlist/guest-wishlist";
import { syncGuestWishlistOnLogin } from "@/lib/wishlist/sync-wishlist";
import { getStoredAccessToken } from "@/lib/auth/token-storage";
import {
  DELIVERY_LOCATION_STORAGE_KEY,
  readPersistedSelectedLocation,
  setActiveRequestStoreId,
  writePersistedSelectedLocation,
} from "@/lib/location/store-context";
import { storeService } from "@/lib/api/store-service";
import { useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/queries/query-keys";

function DarkStoreSync() {
  const queryClient = useQueryClient();
  const activeStoreId = useAtomValue(activeStoreIdAtom);
  const setBrowsingStoreId = useSetAtom(browsingStoreIdAtom);
  const setBrowsingStoreName = useSetAtom(browsingStoreNameAtom);
  const setInitialContextLoading = useSetAtom(initialContextLoadingAtom);
  const setSelectedStoreId = useSetAtom(selectedStoreIdAtom);
  const setSelectedStoreName = useSetAtom(selectedStoreNameAtom);
  const setIsServiceable = useSetAtom(isServiceableAtom);
  const setDeliveryConfirmed = useSetAtom(deliveryConfirmedAtom);
  const setLocationSelected = useSetAtom(locationSelectedAtom);
  const setHasUserSetLocation = useSetAtom(hasUserSetLocationAtom);
  const setLocation = useSetAtom(deliveryLocationAtom);
  const setStoreResolutionLoading = useSetAtom(storeResolutionLoadingAtom);
  const setResolutionError = useSetAtom(storeResolutionErrorAtom);
  const [, setStoreHandlingFee] = useAtom(storeHandlingFeeAtom);

  const revalidatedRef = useRef(false);

  // 1. Fetch initial browsing store context (GET /api/store/initial-context)
  const { data: initialContext, isLoading: isInitialLoading } =
    useInitialStoreContextQuery();

  useEffect(() => {
    setInitialContextLoading(isInitialLoading);
  }, [isInitialLoading, setInitialContextLoading]);

  useEffect(() => {
    if (initialContext?.browsingStoreId) {
      setBrowsingStoreId(initialContext.browsingStoreId);
      setBrowsingStoreName(initialContext.browsingStoreName);
    }
  }, [initialContext, setBrowsingStoreId, setBrowsingStoreName]);

  // 2. Keep apiClient x-store-id synchronized with effective active store
  useEffect(() => {
    setActiveRequestStoreId(activeStoreId);
  }, [activeStoreId]);

  // 3. On browser refresh, revalidate persisted selected location with backend once
  useEffect(() => {
    if (revalidatedRef.current) return;
    revalidatedRef.current = true;

    const persisted = readPersistedSelectedLocation();
    if (!persisted) {
      setStoreResolutionLoading(false);
      return;
    }

    const hasCoords =
      typeof persisted.coordinates?.latitude === "number" &&
      typeof persisted.coordinates?.longitude === "number" &&
      (persisted.coordinates.latitude !== 0 || persisted.coordinates.longitude !== 0);

    if (!hasCoords && !persisted.formattedAddress && !persisted.pincode && !persisted.areaId) {
      setStoreResolutionLoading(false);
      return;
    }

    setStoreResolutionLoading(true);

    storeService
      .resolveLocation({
        latitude: hasCoords ? persisted.coordinates?.latitude : undefined,
        longitude: hasCoords ? persisted.coordinates?.longitude : undefined,
        address: persisted.formattedAddress || undefined,
        pincode: persisted.pincode || undefined,
        pincode_id: persisted.pincodeId || undefined,
        area_id: persisted.areaId || undefined,
      })
      .then((resolved) => {
        const nextServiceable = Boolean(
          resolved.isServiceable && resolved.selectedStoreId
        );
        const nextConfirmed = Boolean(
          nextServiceable && resolved.deliveryConfirmed !== false
        );
        const nextStoreId = nextServiceable ? resolved.selectedStoreId : null;
        const nextStoreName = nextServiceable ? resolved.selectedStoreName : null;

        const updatedLoc = {
          ...persisted,
          isServiceable: nextServiceable,
          deliveryEtaMinutes: nextServiceable ? resolved.deliveryEtaMinutes || 12 : 0,
          darkStoreId: nextStoreId || undefined,
          darkStoreName: nextStoreName || undefined,
          storeAddress: resolved.selectedStoreAddress || persisted.storeAddress,
          storeDistanceKm: resolved.distanceKm ?? persisted.storeDistanceKm,
        };

        setLocation(updatedLoc);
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

        writePersistedSelectedLocation({
          ...updatedLoc,
          locationSelected: true,
          deliveryConfirmed: nextConfirmed,
          selectedStoreId: nextStoreId,
        });

        queryClient.invalidateQueries({ queryKey: ["catalog"] });
        queryClient.invalidateQueries({ queryKey: ["products"] });
        queryClient.invalidateQueries({ queryKey: ["inventory"] });
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.CART.ALL });
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.WISHLISTS.ALL });
      })
      .catch(() => {
        // Keep existing persisted state on transient network failure
      })
      .finally(() => {
        setStoreResolutionLoading(false);
      });
  }, [
    queryClient,
    setDeliveryConfirmed,
    setHasUserSetLocation,
    setIsServiceable,
    setLocation,
    setLocationSelected,
    setResolutionError,
    setSelectedStoreId,
    setSelectedStoreName,
    setStoreResolutionLoading,
  ]);

  const { data: storeDetails } = useStoreDetailsQuery(activeStoreId);
  useStoreInventoryQuery(activeStoreId || "", { page: 1, limit: 100 });

  useEffect(() => {
    if (storeDetails?.settings?.handling_fee !== undefined) {
      const fee = Number(storeDetails.settings.handling_fee || 0);
      setStoreHandlingFee(fee);
    }
  }, [storeDetails, setStoreHandlingFee]);

  return null;
}

function CartServerSync() {
  useMyCartQuery();
  return null;
}

function AuthServerSync() {
  useMeQuery();
  return null;
}

function WishlistServerSync() {
  const session = useAtomValue(authSessionAtom);
  const user = useAtomValue(userProfileAtom);
  const attemptedForTokenRef = useRef<string | null>(null);

  useWishlistIdsQuery();

  useEffect(() => {
    const token = session.token || getStoredAccessToken();
    const isAuthed =
      Boolean(token && token !== "token_vinit_default") &&
      Boolean(session.isAuthenticated || user?.id);

    if (!isAuthed || !token) {
      attemptedForTokenRef.current = null;
      return;
    }

    if (attemptedForTokenRef.current === token) {
      return;
    }

    if (readGuestWishlist().length > 0) {
      attemptedForTokenRef.current = token;
      syncGuestWishlistOnLogin().catch(() => { });
    }
  }, [session.isAuthenticated, session.token, user?.id]);

  return null;
}

function StoreHydrator() {
  const [, setLocation] = useAtom(deliveryLocationAtom);
  const [, setHasSetLocation] = useAtom(hasUserSetLocationAtom);
  const setLocationSelected = useSetAtom(locationSelectedAtom);
  const setIsServiceable = useSetAtom(isServiceableAtom);
  const setDeliveryConfirmed = useSetAtom(deliveryConfirmedAtom);
  const setSelectedStoreId = useSetAtom(selectedStoreIdAtom);
  const setSelectedStoreName = useSetAtom(selectedStoreNameAtom);
  const [, setCartItems] = useAtom(cartItemsAtom);
  const [, setSavedForLater] = useAtom(savedForLaterItemsAtom);
  const [, setUser] = useAtom(userProfileAtom);
  const [, setSession] = useAtom(authSessionAtom);
  const [, setActiveOrder] = useAtom(activeOrderAtom);
  const setGuestWishlistIds = useSetAtom(guestWishlistIdsAtom);

  useEffect(() => {
    try {
      const persisted = readPersistedSelectedLocation();
      if (persisted) {
        setLocation(persisted);
        setLocationSelected(true);
        setHasSetLocation(true);
        setIsServiceable(Boolean(persisted.isServiceable));
        setDeliveryConfirmed(Boolean(persisted.deliveryConfirmed && persisted.isServiceable));
        const restoredStoreId = persisted.isServiceable
          ? persisted.selectedStoreId || persisted.darkStoreId || null
          : null;
        setSelectedStoreId(restoredStoreId);
        setSelectedStoreName(persisted.isServiceable ? persisted.darkStoreName || null : null);
        if (restoredStoreId) {
          setActiveRequestStoreId(restoredStoreId);
        }
      }
    } catch { }

    try {
      const savedCart = localStorage.getItem("tiding_cart");
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        const deduped = deduplicateCartItems(parsed);
        setCartItems(deduped);
        if (Array.isArray(parsed) && deduped.length !== parsed.length) {
          localStorage.setItem("tiding_cart", JSON.stringify(deduped));
        }
      }
    } catch { }

    try {
      const savedLater = localStorage.getItem("tiding_cart_saved_for_later");
      if (savedLater) {
        const parsed = JSON.parse(savedLater);
        const deduped = deduplicateCartItems(parsed);
        setSavedForLater(deduped);
        if (Array.isArray(parsed) && deduped.length !== parsed.length) {
          localStorage.setItem("tiding_cart_saved_for_later", JSON.stringify(deduped));
        }
      }
    } catch { }

    try {
      const savedActiveOrder = localStorage.getItem("tiding_active_placed_order");
      if (savedActiveOrder) {
        const parsed = JSON.parse(savedActiveOrder);
        if (parsed && parsed.orderId) {
          setActiveOrder(parsed);
        }
      }
    } catch { }

    try {
      setGuestWishlistIds(readGuestWishlist());
    } catch { }

    try {
      const savedUser = localStorage.getItem("tiding_user");
      const savedToken = localStorage.getItem("tiding_token");

      if (savedToken && savedToken !== "token_vinit_default") {
        let parsedUser: any = null;
        try {
          if (savedUser) parsedUser = JSON.parse(savedUser);
        } catch { }

        if (parsedUser) {
          setUser(parsedUser);
          setSession({
            user: parsedUser,
            token: savedToken,
            isAuthenticated: true,
          });
        } else {
          // Token exists in storage: authenticate immediately so UI reflects signed-in state!
          setSession({
            user: null,
            token: savedToken,
            isAuthenticated: true,
          });
        }
      } else {
        // User is unauthenticated: ensure clean null state
        setUser(null);
        setSession({
          user: null,
          token: null,
          isAuthenticated: false,
        });
      }
    } catch { }

    const handleLocalLogout = () => {
      setUser(null);
      setSession({
        user: null,
        token: null,
        isAuthenticated: false,
      });
      setGuestWishlistIds(readGuestWishlist());
    };

    const handleAuthExpired = () => {
      import("@/lib/auth/session-cleanup").then(({ clearAllUserSessionData }) => {
        clearAllUserSessionData();
      });
    };

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === DELIVERY_LOCATION_STORAGE_KEY) {
        const persisted = readPersistedSelectedLocation();
        if (persisted) {
          setLocation(persisted);
          setLocationSelected(true);
          setHasSetLocation(true);
          setIsServiceable(Boolean(persisted.isServiceable));
          setDeliveryConfirmed(Boolean(persisted.deliveryConfirmed && persisted.isServiceable));
          const restoredStoreId = persisted.isServiceable
            ? persisted.selectedStoreId || persisted.darkStoreId || null
            : null;
          setSelectedStoreId(restoredStoreId);
          setSelectedStoreName(persisted.isServiceable ? persisted.darkStoreName || null : null);
          setActiveRequestStoreId(restoredStoreId);
        } else {
          setLocationSelected(false);
          setHasSetLocation(false);
          setIsServiceable(false);
          setDeliveryConfirmed(false);
          setSelectedStoreId(null);
          setSelectedStoreName(null);
        }
        return;
      }
      if (e.key === GUEST_WISHLIST_STORAGE_KEY) {
        setGuestWishlistIds(readGuestWishlist());
        return;
      }
      if (e.key === "tiding_token" || e.key === "tiding_user") {
        if (!e.newValue) {
          // Token or user was removed in another tab
          import("@/lib/auth/session-cleanup").then(({ clearAllUserSessionData }) => {
            clearAllUserSessionData();
          });
        } else if (e.key === "tiding_token") {
          // Switched account in another tab: clear queries and re-sync
          import("@/lib/query-client").then(({ getQueryClient }) => {
            const qc = getQueryClient();
            qc.cancelQueries();
            qc.clear();
          });
          const savedUser = localStorage.getItem("tiding_user");
          const parsedUser = savedUser ? JSON.parse(savedUser) : null;
          setUser(parsedUser);
          setSession({
            user: parsedUser,
            token: e.newValue,
            isAuthenticated: true,
          });
        }
      }
    };

    window.addEventListener("tiding_auth_expired", handleAuthExpired);
    window.addEventListener("tiding_auth_logout", handleLocalLogout);
    window.addEventListener("storage", handleStorageChange);

    return () => {
      window.removeEventListener("tiding_auth_expired", handleAuthExpired);
      window.removeEventListener("tiding_auth_logout", handleLocalLogout);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [
    setLocation,
    setHasSetLocation,
    setLocationSelected,
    setIsServiceable,
    setDeliveryConfirmed,
    setSelectedStoreId,
    setSelectedStoreName,
    setCartItems,
    setSavedForLater,
    setUser,
    setSession,
    setGuestWishlistIds,
  ]);

  return null;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      <JotaiClientProvider>
        <StoreHydrator />
        <TanStackQueryProvider>
          <AuthServerSync />
          <WishlistServerSync />
          <CartServerSync />
          <DarkStoreSync />
          {children}
          <Toaster
            position="top-right"
            richColors
            style={{
              fontFamily: "var(--font-poppins), 'Poppins', sans-serif",
            }}
            toastOptions={{
              style: {
                fontFamily: "var(--font-poppins), 'Poppins', sans-serif",
                borderRadius: "0.85rem",
              },
              className: "font-sans",
            }}
          />
        </TanStackQueryProvider>
      </JotaiClientProvider>
    </ThemeProvider>
  );
}
