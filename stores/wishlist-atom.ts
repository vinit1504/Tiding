import { atom } from "jotai";
import { Wishlist, WishlistItem } from "@/types/wishlist";

export type WishlistSyncStatus = "idle" | "syncing" | "error";

// Guest wishlist product IDs (hydrated client-only from localStorage key "guestWishlist")
export const guestWishlistIdsAtom = atom<string[]>([]);

// Authenticated user's wishlisted Product IDs (in-memory only, scoped per session)
export const wishlistProductIdsAtom = atom<string[]>([]);

// Authenticated user's wishlisted Variant IDs (in-memory only)
export const wishlistVariantIdsAtom = atom<string[]>([]);

// Combined lookup IDs for authenticated user (union of productIds & variantIds)
export const wishlistIdsAtom = atom<string[]>((get) => {
  const pIds = get(wishlistProductIdsAtom);
  const vIds = get(wishlistVariantIdsAtom);
  return Array.from(new Set([...pIds, ...vIds]));
});

// Map of productId / variantId -> wishlistItemId for instant removal
export const wishlistItemIdMapAtom = atom<Record<string, string>>({});

// In-flight request lock map keyed by productId / variantId to prevent double clicks
export const wishlistPendingIdsAtom = atom<Record<string, boolean>>({});

// Login synchronization status
export const wishlistSyncStatusAtom = atom<WishlistSyncStatus>("idle");

// Active / default wishlist details
export const activeWishlistAtom = atom<Wishlist | null>(null);

// Customer's loaded wishlist items
export const customerWishlistItemsAtom = atom<WishlistItem[]>([]);

// Direct authoritative count provided by backend API (/wishlist/ids or /wishlist)
export const wishlistServerCountAtom = atom<number | null>(null);

// Derived count of wishlisted items (works across both authenticated and guest states)
export const wishlistCountAtom = atom((get) => {
  const serverCount = get(wishlistServerCountAtom);
  if (typeof serverCount === "number") return serverCount;

  const items = get(customerWishlistItemsAtom);
  if (items.length > 0) return items.length;

  const productIds = get(wishlistProductIdsAtom);
  if (productIds.length > 0) return productIds.length;

  const itemMap = get(wishlistItemIdMapAtom);
  const uniqueItemIds = new Set(Object.values(itemMap));
  if (uniqueItemIds.size > 0) return uniqueItemIds.size;

  const guestIds = get(guestWishlistIdsAtom);
  return guestIds.length;
});
