"use client";

import { getDefaultStore } from "jotai";
import { getQueryClient } from "@/lib/query-client";
import { QUERY_KEYS } from "@/queries/query-keys";
import { wishlistService } from "@/lib/api/wishlist-service";
import { getStoredAccessToken } from "@/lib/auth/token-storage";
import {
  clearGuestWishlistStorage,
  readGuestWishlist,
} from "./guest-wishlist";
import {
  activeWishlistAtom,
  customerWishlistItemsAtom,
  guestWishlistIdsAtom,
  wishlistItemIdMapAtom,
  wishlistProductIdsAtom,
  wishlistServerCountAtom,
  wishlistSyncStatusAtom,
  wishlistVariantIdsAtom,
} from "@/stores/wishlist-atom";
import { SyncWishlistResponse, WishlistItem } from "@/types/wishlist";

let inFlightSyncPromise: Promise<boolean> | null = null;

/**
 * Applies backend wishlist items/IDs into centralized Jotai state.
 */
export function applyWishlistResponseToAtoms(res: SyncWishlistResponse): void {
  const store = getDefaultStore();
  const items: WishlistItem[] = Array.isArray(res.items) ? res.items : [];
  const pIds = new Set<string>(
    Array.isArray(res.productIds) ? res.productIds.map(String) : []
  );
  const vIds = new Set<string>(
    Array.isArray(res.variantIds) ? res.variantIds.map(String) : []
  );
  const itemMap: Record<string, string> = {};

  for (const item of items) {
    const pId = item.productId || item.product_id || item.product?.id;
    const vId = item.variantId || item.variant_id || item.variant?.id;
    if (pId) {
      pIds.add(String(pId));
      if (item.id) itemMap[String(pId)] = item.id;
    }
    if (vId) {
      vIds.add(String(vId));
      if (item.id) itemMap[String(vId)] = item.id;
    }
  }

  const distinctPIds = Array.from(pIds);
  const distinctVIds = Array.from(vIds);

  store.set(wishlistProductIdsAtom, distinctPIds);
  store.set(wishlistVariantIdsAtom, distinctVIds);
  if (Object.keys(itemMap).length > 0) {
    store.set(wishlistItemIdMapAtom, itemMap);
  }
  if (items.length > 0) {
    store.set(customerWishlistItemsAtom, items);
  }
  if (res.wishlist) {
    store.set(activeWishlistAtom, res.wishlist);
  }
  store.set(
    wishlistServerCountAtom,
    typeof res.total === "number"
      ? res.total
      : items.length > 0
      ? items.length
      : distinctPIds.length
  );
}

/**
 * Synchronizes guest wishlist product IDs from localStorage into the authenticated user's
 * database wishlist after login.
 *
 * Guarantees:
 * - Waits until a valid access token is present.
 * - Prevents duplicate concurrent sync requests via `inFlightSyncPromise`.
 * - Replaces frontend wishlist state with the merged backend response.
 * - Removes `guestWishlist` from localStorage ONLY after successful sync.
 * - Retains `guestWishlist` for retry if sync fails.
 * - When `guestWishlist` is empty, skips `/wishlist/sync` and fetches user's existing wishlist.
 */
export async function syncGuestWishlistOnLogin(): Promise<boolean> {
  if (typeof window === "undefined") return false;

  const token = getStoredAccessToken();
  if (!token || token === "token_vinit_default") {
    return false;
  }

  if (inFlightSyncPromise) {
    return inFlightSyncPromise;
  }

  const store = getDefaultStore();
  const queryClient = getQueryClient();
  const guestIds = readGuestWishlist();

  // If guest wishlist is empty, simply fetch the user's existing wishlist
  if (guestIds.length === 0) {
    store.set(wishlistSyncStatusAtom, "idle");
    await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.WISHLISTS.ALL });
    return true;
  }

  inFlightSyncPromise = (async () => {
    store.set(wishlistSyncStatusAtom, "syncing");
    try {
      const synced = await wishlistService.syncWishlist(guestIds);

      // Replace frontend wishlist state with final merged backend response
      applyWishlistResponseToAtoms(synced);

      // Remove guestWishlist ONLY after successful synchronization
      clearGuestWishlistStorage();
      store.set(guestWishlistIdsAtom, []);
      store.set(wishlistSyncStatusAtom, "idle");

      // Refresh TanStack Query wishlist caches with authoritative backend data
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.WISHLISTS.ALL });
      return true;
    } catch (err) {
      // Retain guestWishlist in localStorage so it can be retried later
      console.warn("[WishlistSync] Failed to sync guest wishlist on login:", err);
      store.set(wishlistSyncStatusAtom, "error");
      // Still load existing user wishlist so UI stays usable
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.WISHLISTS.ALL }).catch(() => {});
      return false;
    } finally {
      inFlightSyncPromise = null;
    }
  })();

  return inFlightSyncPromise;
}
