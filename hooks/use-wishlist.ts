"use client";

import { useCallback, useMemo } from "react";
import { useAtom, useAtomValue } from "jotai";
import {
  guestWishlistIdsAtom,
  wishlistIdsAtom,
  wishlistProductIdsAtom,
  wishlistItemIdMapAtom,
  wishlistPendingIdsAtom,
  wishlistServerCountAtom,
  wishlistSyncStatusAtom,
  customerWishlistItemsAtom,
} from "@/stores/wishlist-atom";
import {
  useWishlistIdsQuery,
  useAddToWishlistMutation,
  useRemoveFromWishlistMutation,
  useUpdateWishlistItemMutation,
  useClearWishlistMutation,
  useMoveWishlistItemToCartMutation,
  useMoveAllWishlistToCartMutation,
  useShareWishlistMutation,
  useSetDefaultWishlistMutation,
  useCreateWishlistMutation,
  useDeleteWishlistMutation,
} from "@/queries/wishlist/use-wishlist-queries";
import { wishlistService } from "@/lib/api/wishlist-service";
import {
  addToGuestWishlistStorage,
  clearGuestWishlistStorage,
  removeFromGuestWishlistStorage,
} from "@/lib/wishlist/guest-wishlist";
import { syncGuestWishlistOnLogin } from "@/lib/wishlist/sync-wishlist";
import { AddWishlistItemPayload, WishlistPriority } from "@/types/wishlist";
import { toast } from "sonner";
import { authSessionAtom, userProfileAtom } from "@/stores";
import { getStoredAccessToken } from "@/lib/auth/token-storage";
import { flyHeartToHeader } from "@/lib/utils/wishlist-animation";

export function useWishlist() {
  const [guestIds, setGuestIds] = useAtom(guestWishlistIdsAtom);
  const [authWishlistIds] = useAtom(wishlistIdsAtom);
  const [authProductIds] = useAtom(wishlistProductIdsAtom);
  const [itemIdMap, setItemIdMap] = useAtom(wishlistItemIdMapAtom);
  const pendingMap = useAtomValue(wishlistPendingIdsAtom);
  const syncStatus = useAtomValue(wishlistSyncStatusAtom);
  const [customerItems] = useAtom(customerWishlistItemsAtom);
  const serverCount = useAtomValue(wishlistServerCountAtom);
  const session = useAtomValue(authSessionAtom);
  const user = useAtomValue(userProfileAtom);

  const storedToken =
    typeof window !== "undefined" ? getStoredAccessToken() : null;
  const activeToken = session.token || storedToken;
  const isAuthenticated =
    Boolean(activeToken && activeToken !== "token_vinit_default") &&
    Boolean(session.isAuthenticated || user?.id);

  // Background ID sync query (auto-disabled when guest)
  const idsQuery = useWishlistIdsQuery();

  // Mutations
  const addMutation = useAddToWishlistMutation();
  const removeMutation = useRemoveFromWishlistMutation();
  const updateMutation = useUpdateWishlistItemMutation();
  const clearMutation = useClearWishlistMutation();
  const moveToCartMutation = useMoveWishlistItemToCartMutation();
  const moveAllToCartMutation = useMoveAllWishlistToCartMutation();
  const shareMutation = useShareWishlistMutation();
  const setDefaultMutation = useSetDefaultWishlistMutation();
  const createWishlistMutation = useCreateWishlistMutation();
  const deleteWishlistMutation = useDeleteWishlistMutation();

  const wishlistIds = isAuthenticated ? authWishlistIds : guestIds;

  const wishlistCount = useMemo(() => {
    if (!isAuthenticated) {
      return guestIds.length;
    }
    if (typeof serverCount === "number") return serverCount;
    if (customerItems.length > 0) return customerItems.length;
    return authProductIds.length;
  }, [isAuthenticated, guestIds.length, serverCount, customerItems.length, authProductIds.length]);

  const idSet = useMemo(() => new Set(wishlistIds), [wishlistIds]);

  /**
   * Fast O(1) check if a product or variant is currently wishlisted
   */
  const isWishlisted = useCallback(
    (productId?: string, variantId?: string): boolean => {
      if (!isAuthenticated) {
        return Boolean(productId && idSet.has(productId));
      }
      if (variantId && idSet.has(variantId)) return true;
      if (productId && idSet.has(productId)) return true;
      return false;
    },
    [idSet, isAuthenticated]
  );

  /**
   * Check whether a wishlist API operation is currently in flight for this product/variant
   */
  const isItemPending = useCallback(
    (productId?: string, variantId?: string): boolean => {
      if (productId && pendingMap[productId]) return true;
      if (variantId && pendingMap[variantId]) return true;
      return false;
    },
    [pendingMap]
  );

  /**
   * Finds the wishlistItemId if already saved (authenticated)
   */
  const getWishlistItemId = useCallback(
    (productId?: string, variantId?: string): string | undefined => {
      if (variantId && itemIdMap[variantId]) return itemIdMap[variantId];
      if (productId && itemIdMap[productId]) return itemIdMap[productId];
      const match = customerItems.find((it: any) => {
        const pId = it.productId || it.product_id || it.product?.id;
        const vId = it.variantId || it.variant_id || it.variant?.id;
        if (variantId && vId && String(vId) === String(variantId)) return true;
        if (productId && pId && String(pId) === String(productId)) return true;
        return false;
      });
      return match?.id;
    },
    [itemIdMap, customerItems]
  );

  /**
   * Add item to wishlist (guest localStorage or authenticated backend)
   */
  const addToWishlist = useCallback(
    async (
      product: {
        id: string;
        variantId?: string;
        name?: string;
      },
      options?: {
        priority?: WishlistPriority;
        notifyOnPriceDrop?: boolean;
        notifyOnRestock?: boolean;
        notes?: string;
        triggerElement?: HTMLElement | null;
      }
    ) => {
      if (!product?.id) return;

      if (!isAuthenticated) {
        const { ids, added } = addToGuestWishlistStorage(product.id);
        setGuestIds(ids);
        if (added) {
          if (options?.triggerElement) {
            flyHeartToHeader(options.triggerElement);
          }
          toast.success(
            product.name ? `Added ${product.name} to wishlist!` : "Added to wishlist!"
          );
        }
        return;
      }

      if (isItemPending(product.id, product.variantId)) return;

      try {
        if (options?.triggerElement) {
          flyHeartToHeader(options.triggerElement);
        }

        const payload: AddWishlistItemPayload = {
          productId: product.id,
          variantId: product.variantId,
          priority: options?.priority || "HIGH",
          notifyOnPriceDrop: options?.notifyOnPriceDrop ?? true,
          notifyOnRestock: options?.notifyOnRestock ?? true,
          notes: options?.notes,
        };

        await addMutation.mutateAsync(payload);
        toast.success(
          product.name ? `Added ${product.name} to wishlist!` : "Added to wishlist!"
        );
      } catch {
        // Error toast and state rollback handled in useAddToWishlistMutation.onError
      }
    },
    [isAuthenticated, setGuestIds, isItemPending, addMutation]
  );

  /**
   * Remove item from wishlist (guest localStorage or authenticated backend)
   */
  const removeFromWishlist = useCallback(
    async (productId?: string, variantId?: string, customItemId?: string) => {
      if (!isAuthenticated) {
        const targetId = productId || customItemId;
        if (!targetId) return;
        const { ids, removed } = removeFromGuestWishlistStorage(targetId);
        setGuestIds(ids);
        if (removed) {
          toast.success("Removed from wishlist");
        }
        return;
      }

      if (isItemPending(productId, variantId)) return;

      let resolvedItemId = customItemId || getWishlistItemId(productId, variantId);

      // If we don't have the wishlist item row ID in memory, query customer's wishlist items
      if (!resolvedItemId && (productId || variantId)) {
        try {
          const listRes = await wishlistService.getCustomerWishlist({ limit: 100 });
          const itemsList = listRes?.items || [];
          const match = itemsList.find((it: any) => {
            const pId = it.productId || it.product_id || it.product?.id;
            const vId = it.variantId || it.variant_id || it.variant?.id;
            if (variantId && vId && String(vId) === String(variantId)) return true;
            if (productId && pId && String(pId) === String(productId)) return true;
            if (productId && it.id && String(it.id) === String(productId)) return true;
            return false;
          });

          if (match?.id) {
            resolvedItemId = match.id;
            setItemIdMap((prev: Record<string, string>) => ({
              ...prev,
              ...(productId ? { [productId]: match.id } : {}),
              ...(variantId ? { [variantId]: match.id } : {}),
            }));
          }
        } catch (fetchErr) {
          console.warn("Could not fetch customer wishlist items for resolution:", fetchErr);
        }
      }

      const targetDeleteId = resolvedItemId || productId || variantId;
      if (!targetDeleteId) return;

      try {
        await removeMutation.mutateAsync({
          itemId: targetDeleteId,
          productId,
          variantId,
        });
        toast.success("Removed from wishlist");
      } catch {
        // Error toast and state rollback handled in useRemoveFromWishlistMutation.onError
      }
    },
    [
      isAuthenticated,
      setGuestIds,
      isItemPending,
      getWishlistItemId,
      removeMutation,
      setItemIdMap,
    ]
  );

  /**
   * Toggle item in/out of wishlist
   */
  const toggleWishlist = useCallback(
    async (
      product: {
        id: string;
        variantId?: string;
        name?: string;
      },
      triggerElement?: HTMLElement | null
    ) => {
      if (!product?.id) return;
      if (isAuthenticated && isItemPending(product.id, product.variantId)) return;

      const currentlySaved = isWishlisted(product.id, product.variantId);

      if (currentlySaved) {
        await removeFromWishlist(product.id, product.variantId);
      } else {
        await addToWishlist(product, { triggerElement });
      }
    },
    [isAuthenticated, isItemPending, isWishlisted, removeFromWishlist, addToWishlist]
  );

  /**
   * Clear wishlist (guest localStorage or authenticated backend)
   */
  const clearWishlist = useCallback(async () => {
    if (!isAuthenticated) {
      clearGuestWishlistStorage();
      setGuestIds([]);
      toast.success("Wishlist cleared");
      return;
    }
    return await clearMutation.mutateAsync();
  }, [isAuthenticated, setGuestIds, clearMutation]);

  /**
   * Move single item to customer cart
   */
  const moveToCart = useCallback(
    async (itemId: string, areaId?: string) => {
      return await moveToCartMutation.mutateAsync({ itemId, areaId });
    },
    [moveToCartMutation]
  );

  /**
   * Bulk move all wishlist items to cart
   */
  const moveAllToCart = useCallback(
    async (wishlistId: string) => {
      return await moveAllToCartMutation.mutateAsync(wishlistId);
    },
    [moveAllToCartMutation]
  );

  return {
    isAuthenticated,
    wishlistIds,
    guestWishlistIds: guestIds,
    wishlistCount,
    customerItems,
    syncStatus,
    isWishlisted,
    isItemPending,
    getWishlistItemId,
    addToWishlist,
    removeFromWishlist,
    toggleWishlist,
    syncGuestWishlist: syncGuestWishlistOnLogin,
    moveToCart,
    moveAllToCart,
    clearWishlist,
    updateItem: updateMutation.mutateAsync,
    shareWishlist: shareMutation.mutateAsync,
    setDefaultWishlist: setDefaultMutation.mutateAsync,
    createWishlist: createWishlistMutation.mutateAsync,
    deleteWishlist: deleteWishlistMutation.mutateAsync,
    isLoadingIds: idsQuery.isLoading,
    isMutating:
      addMutation.isPending ||
      removeMutation.isPending ||
      clearMutation.isPending,
  };
}
