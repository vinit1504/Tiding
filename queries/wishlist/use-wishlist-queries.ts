"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getDefaultStore, useAtomValue, useSetAtom } from "jotai";
import { wishlistService } from "@/lib/api/wishlist-service";
import { catalogService } from "@/lib/api/catalog-service";
import { QUERY_KEYS } from "@/queries/query-keys";
import {
  authSessionAtom,
  activeStoreIdAtom,
  wishlistProductIdsAtom,
  wishlistVariantIdsAtom,
  wishlistItemIdMapAtom,
  wishlistPendingIdsAtom,
  customerWishlistItemsAtom,
  wishlistServerCountAtom,
} from "@/stores";
import {
  CustomerWishlistQuery,
  AddWishlistItemPayload,
  UpdateWishlistItemPayload,
  CreateWishlistPayload,
  UpdateWishlistPayload,
} from "@/types/wishlist";
import { CatalogProduct } from "@/types/catalog";
import { toast } from "sonner";
import { useCurrentUserId } from "@/hooks/use-auth";
import { getStoredAccessToken } from "@/lib/auth/token-storage";

function useWishlistAuthState() {
  const userId = useCurrentUserId();
  const session = useAtomValue(authSessionAtom);
  const storedToken = typeof window !== "undefined" ? getStoredAccessToken() : null;
  const activeToken = session.token || storedToken;
  const isAuthed =
    Boolean(activeToken && activeToken !== "token_vinit_default") &&
    Boolean(userId || session.isAuthenticated);
  return { userId, isAuthed };
}

function setPendingForKeys(keys: (string | undefined)[], pending: boolean) {
  const cleanKeys = keys.filter((k): k is string => Boolean(k));
  if (cleanKeys.length === 0) return;
  const store = getDefaultStore();
  store.set(wishlistPendingIdsAtom, (prev) => {
    const next = { ...prev };
    for (const k of cleanKeys) {
      if (pending) next[k] = true;
      else delete next[k];
    }
    return next;
  });
}

// ======================== QUERIES ========================

/**
 * 1. Location-Aware Customer Wishlist
 */
export function useCustomerWishlistQuery(params: CustomerWishlistQuery = {}) {
  const { userId, isAuthed } = useWishlistAuthState();
  const activeStoreId = useAtomValue(activeStoreIdAtom);
  const resolvedStoreId = params.storeId || activeStoreId || undefined;
  const queryParams: CustomerWishlistQuery = resolvedStoreId
    ? { ...params, storeId: resolvedStoreId }
    : params;

  const setLoadedItems = useSetAtom(customerWishlistItemsAtom);
  const setProductIds = useSetAtom(wishlistProductIdsAtom);
  const setVariantIds = useSetAtom(wishlistVariantIdsAtom);
  const setItemMap = useSetAtom(wishlistItemIdMapAtom);
  const setServerCount = useSetAtom(wishlistServerCountAtom);

  return useQuery({
    queryKey: QUERY_KEYS.WISHLISTS.CUSTOMER(userId, queryParams as Record<string, unknown>),
    queryFn: async () => {
      const data = await wishlistService.getCustomerWishlist(queryParams);
      if (data?.items) {
        setLoadedItems(data.items);
        const pIds: string[] = [];
        const vIds: string[] = [];
        const itemMap: Record<string, string> = {};

        data.items.forEach((item: any) => {
          const pId = item.productId || item.product_id || item.product?.id;
          const vId = item.variantId || item.variant_id || item.variant?.id;
          if (pId) {
            pIds.push(String(pId));
            itemMap[String(pId)] = item.id;
          }
          if (vId) {
            vIds.push(String(vId));
            itemMap[String(vId)] = item.id;
          }
        });

        const distinctPIds = Array.from(new Set(pIds));
        setProductIds(distinctPIds);
        setVariantIds(Array.from(new Set(vIds)));
        setItemMap(itemMap);
        setServerCount(data.total ?? data.items.length);
      }
      return data;
    },
    enabled: isAuthed,
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
}

/**
 * 2. Lightweight Heart Icons Sync IDs
 */
export function useWishlistIdsQuery() {
  const { userId, isAuthed } = useWishlistAuthState();

  const setProductIds = useSetAtom(wishlistProductIdsAtom);
  const setVariantIds = useSetAtom(wishlistVariantIdsAtom);
  const setItemMap = useSetAtom(wishlistItemIdMapAtom);
  const setServerCount = useSetAtom(wishlistServerCountAtom);
  const setLoadedItems = useSetAtom(customerWishlistItemsAtom);

  return useQuery({
    queryKey: QUERY_KEYS.WISHLISTS.IDS(userId),
    queryFn: async () => {
      const data = await wishlistService.getWishlistIds();

      // Clean up any stale legacy localStorage keys (never touch "guestWishlist" here)
      if (typeof window !== "undefined") {
        try {
          localStorage.removeItem("tiding_wishlist_ids");
        } catch {}
      }

      let pIds: string[] = [];
      let vIds: string[] = [];
      const itemMap: Record<string, string> = {};

      if (Array.isArray(data)) {
        pIds = data.map(String);
      } else {
        pIds = Array.isArray(data?.productIds) ? data.productIds.map(String) : [];
        vIds = Array.isArray(data?.variantIds) ? data.variantIds.map(String) : [];

        if (Array.isArray(data?.items) && data.items.length > 0) {
          data.items.forEach((item) => {
            const pId = item.productId || (item as any).product_id;
            const vId = item.variantId || (item as any).variant_id;
            if (pId) {
              itemMap[pId] = item.id;
              pIds.push(pId);
            }
            if (vId) {
              itemMap[vId] = item.id;
              vIds.push(vId);
            }
          });
          setLoadedItems(data.items);
        }
      }

      const distinctPIds = Array.from(new Set(pIds));
      const distinctVIds = Array.from(new Set(vIds));
      const totalCount =
        Array.isArray(data?.items) && data.items.length > 0
          ? data.items.length
          : distinctPIds.length;

      setProductIds(distinctPIds);
      setVariantIds(distinctVIds);
      if (Object.keys(itemMap).length > 0) {
        setItemMap((prev) => ({ ...prev, ...itemMap }));
      }
      setServerCount(totalCount);

      return data;
    },
    enabled: isAuthed,
    staleTime: 1000 * 30, // 30 seconds
    refetchOnWindowFocus: true,
  });
}

/**
 * 3. List My Wishlists
 */
export function useMyWishlistsQuery() {
  const { userId, isAuthed } = useWishlistAuthState();

  return useQuery({
    queryKey: QUERY_KEYS.WISHLISTS.MY(userId),
    queryFn: () => wishlistService.getMyWishlists(),
    enabled: isAuthed,
    staleTime: 1000 * 60 * 5,
  });
}

/**
 * 4. Get Public Shared Wishlist
 */
export function usePublicWishlistQuery(shareToken: string) {
  return useQuery({
    queryKey: QUERY_KEYS.WISHLISTS.PUBLIC(shareToken),
    queryFn: () => wishlistService.getPublicWishlist(shareToken),
    enabled: !!shareToken,
    staleTime: 1000 * 60 * 5,
  });
}

/**
 * 5. Fetch Guest Wishlist Product Details from Catalog API
 */
export function useGuestWishlistProductsQuery(
  productIds: string[],
  storeId?: string,
  enabled = true
) {
  const activeStoreId = useAtomValue(activeStoreIdAtom);
  const effectiveStoreId = storeId || activeStoreId || undefined;

  return useQuery<Array<{ productId: string; product: CatalogProduct | null }>>({
    queryKey: QUERY_KEYS.WISHLISTS.GUEST_PRODUCTS(productIds, effectiveStoreId),
    queryFn: async () => {
      const results = await Promise.allSettled(
        productIds.map((id) => catalogService.getProductByIdOrSlug(id, effectiveStoreId))
      );
      return productIds.map((productId, idx) => {
        const res = results[idx];
        return {
          productId,
          product: res && res.status === "fulfilled" ? res.value : null,
        };
      });
    },
    enabled: enabled && productIds.length > 0,
    staleTime: 1000 * 60 * 2,
  });
}

/**
 * Single Wishlist by ID
 */
export function useWishlistDetailQuery(wishlistId: string) {
  const { userId, isAuthed } = useWishlistAuthState();

  return useQuery({
    queryKey: QUERY_KEYS.WISHLISTS.DETAIL(wishlistId, userId),
    queryFn: () => wishlistService.getWishlistById(wishlistId),
    enabled: isAuthed && !!wishlistId,
  });
}

// ======================== MUTATIONS ========================

/**
 * Add Item to Wishlist
 */
export function useAddToWishlistMutation() {
  const queryClient = useQueryClient();
  const setProductIds = useSetAtom(wishlistProductIdsAtom);
  const setVariantIds = useSetAtom(wishlistVariantIdsAtom);
  const setItemMap = useSetAtom(wishlistItemIdMapAtom);
  const setServerCount = useSetAtom(wishlistServerCountAtom);

  return useMutation({
    mutationFn: (payload: AddWishlistItemPayload) =>
      wishlistService.addItem(payload),
    onMutate: async (payload) => {
      setPendingForKeys([payload.productId, payload.variantId], true);
      const store = getDefaultStore();
      const prevProductIds = store.get(wishlistProductIdsAtom);
      const prevVariantIds = store.get(wishlistVariantIdsAtom);
      const prevServerCount = store.get(wishlistServerCountAtom);

      const alreadyPresent = prevProductIds.includes(payload.productId);
      if (payload.productId && !alreadyPresent) {
        setProductIds((prev) => Array.from(new Set([...prev, payload.productId])));
      }
      if (payload.variantId) {
        const vId = payload.variantId;
        setVariantIds((prev) => Array.from(new Set([...prev, vId])));
      }
      if (!alreadyPresent) {
        setServerCount((prev) =>
          typeof prev === "number" ? prev + 1 : prevProductIds.length + 1
        );
      }

      return { prevProductIds, prevVariantIds, prevServerCount };
    },
    onSuccess: (data, variables) => {
      if (data?.id) {
        setItemMap((prev) => ({
          ...prev,
          [variables.productId]: data.id,
          ...(variables.variantId ? { [variables.variantId]: data.id } : {}),
        }));
      }
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.WISHLISTS.ALL });
    },
    onError: (err: any, _variables, context) => {
      if (context) {
        setProductIds(context.prevProductIds);
        setVariantIds(context.prevVariantIds);
        setServerCount(context.prevServerCount);
      }
      toast.error(err?.message || "Failed to add item to wishlist");
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.WISHLISTS.ALL });
    },
    onSettled: (_data, _err, variables) => {
      setPendingForKeys([variables.productId, variables.variantId], false);
    },
  });
}

/**
 * Update Wishlist Item
 */
export function useUpdateWishlistItemMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      itemId,
      payload,
    }: {
      itemId: string;
      payload: UpdateWishlistItemPayload;
    }) => wishlistService.updateItem(itemId, payload),
    onSuccess: () => {
      toast.success("Wishlist item updated");
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.WISHLISTS.ALL });
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to update wishlist item");
    },
  });
}

/**
 * Remove Item from Wishlist
 */
export function useRemoveFromWishlistMutation() {
  const queryClient = useQueryClient();
  const setProductIds = useSetAtom(wishlistProductIdsAtom);
  const setVariantIds = useSetAtom(wishlistVariantIdsAtom);
  const setItemMap = useSetAtom(wishlistItemIdMapAtom);
  const setCustomerItems = useSetAtom(customerWishlistItemsAtom);
  const setServerCount = useSetAtom(wishlistServerCountAtom);

  return useMutation({
    mutationFn: ({
      itemId,
      productId,
    }: {
      itemId: string;
      productId?: string;
      variantId?: string;
    }) => wishlistService.removeItem(itemId, productId),
    onMutate: async ({ itemId, productId, variantId }) => {
      setPendingForKeys([productId, variantId, itemId], true);
      const store = getDefaultStore();
      const prevCustomerItems = store.get(customerWishlistItemsAtom);
      const prevProductIds = store.get(wishlistProductIdsAtom);
      const prevVariantIds = store.get(wishlistVariantIdsAtom);
      const prevItemMap = store.get(wishlistItemIdMapAtom);
      const prevServerCount = store.get(wishlistServerCountAtom);

      // Optimistic removal
      setCustomerItems((prev) =>
        prev.filter((item) => {
          const pId = item.productId || item.product_id || item.product?.id;
          if (item.id === itemId) return false;
          if (productId && pId && String(pId) === String(productId)) return false;
          return true;
        })
      );

      if (productId) {
        setProductIds((prev) => prev.filter((id) => id !== productId));
      }
      if (variantId) {
        setVariantIds((prev) => prev.filter((id) => id !== variantId));
      }
      setItemMap((prev) => {
        const next = { ...prev };
        if (productId) delete next[productId];
        if (variantId) delete next[variantId];
        return next;
      });
      setServerCount((prev) =>
        typeof prev === "number" ? Math.max(0, prev - 1) : Math.max(0, prevProductIds.length - 1)
      );

      return {
        prevCustomerItems,
        prevProductIds,
        prevVariantIds,
        prevItemMap,
        prevServerCount,
      };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.WISHLISTS.ALL });
    },
    onError: (err: any, _variables, context) => {
      if (context) {
        setCustomerItems(context.prevCustomerItems);
        setProductIds(context.prevProductIds);
        setVariantIds(context.prevVariantIds);
        setItemMap(context.prevItemMap);
        setServerCount(context.prevServerCount);
      }
      toast.error(err?.message || "Failed to remove item from wishlist");
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.WISHLISTS.ALL });
    },
    onSettled: (_data, _err, variables) => {
      setPendingForKeys([variables.productId, variables.variantId, variables.itemId], false);
    },
  });
}

/**
 * Clear Wishlist Items
 */
export function useClearWishlistMutation() {
  const queryClient = useQueryClient();
  const setProductIds = useSetAtom(wishlistProductIdsAtom);
  const setVariantIds = useSetAtom(wishlistVariantIdsAtom);
  const setItemMap = useSetAtom(wishlistItemIdMapAtom);
  const setCustomerItems = useSetAtom(customerWishlistItemsAtom);
  const setServerCount = useSetAtom(wishlistServerCountAtom);

  return useMutation({
    mutationFn: () => wishlistService.clearWishlist(),
    onMutate: async () => {
      const store = getDefaultStore();
      const prevCustomerItems = store.get(customerWishlistItemsAtom);
      const prevProductIds = store.get(wishlistProductIdsAtom);
      const prevVariantIds = store.get(wishlistVariantIdsAtom);
      const prevItemMap = store.get(wishlistItemIdMapAtom);
      const prevServerCount = store.get(wishlistServerCountAtom);

      setCustomerItems([]);
      setProductIds([]);
      setVariantIds([]);
      setItemMap({});
      setServerCount(0);

      return {
        prevCustomerItems,
        prevProductIds,
        prevVariantIds,
        prevItemMap,
        prevServerCount,
      };
    },
    onSuccess: () => {
      toast.success("Wishlist cleared");
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.WISHLISTS.ALL });
    },
    onError: (err: any, _variables, context) => {
      if (context) {
        setCustomerItems(context.prevCustomerItems);
        setProductIds(context.prevProductIds);
        setVariantIds(context.prevVariantIds);
        setItemMap(context.prevItemMap);
        setServerCount(context.prevServerCount);
      }
      toast.error(err?.message || "Failed to clear wishlist");
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.WISHLISTS.ALL });
    },
  });
}

/**
 * 1-Click Move Wishlist Item to Cart
 */
export function useMoveWishlistItemToCartMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ itemId, areaId }: { itemId: string; areaId?: string }) =>
      wishlistService.addItemToCart(itemId, areaId),
    onSuccess: () => {
      toast.success("Item moved to cart!");
      // Invalidate both Cart and Wishlist
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.CART.ALL });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.WISHLISTS.ALL });
    },
    onError: (err: any) => {
      toast.error(err?.message || "Could not move item to cart");
    },
  });
}

/**
 * Bulk Move All Wishlist Items to Cart
 */
export function useMoveAllWishlistToCartMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (wishlistId: string) => wishlistService.moveAllToCart(wishlistId),
    onSuccess: (data) => {
      const count = data?.transferredCount;
      toast.success(
        count !== undefined
          ? `Transferred ${count} in-stock item(s) to your cart!`
          : "In-stock items transferred to your cart!"
      );
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.CART.ALL });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.WISHLISTS.ALL });
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to move items to cart");
    },
  });
}

/**
 * Generate / Toggle Public Share Link
 */
export function useShareWishlistMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (wishlistId: string) =>
      wishlistService.generateShareLink(wishlistId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.WISHLISTS.ALL });
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to generate share link");
    },
  });
}

/**
 * Set as Default Wishlist
 */
export function useSetDefaultWishlistMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (wishlistId: string) =>
      wishlistService.setDefaultWishlist(wishlistId),
    onSuccess: () => {
      toast.success("Default wishlist updated");
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.WISHLISTS.ALL });
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to set default wishlist");
    },
  });
}

/**
 * Create Custom Wishlist
 */
export function useCreateWishlistMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateWishlistPayload) =>
      wishlistService.createWishlist(payload),
    onSuccess: () => {
      toast.success("Wishlist created successfully!");
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.WISHLISTS.ALL });
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to create wishlist");
    },
  });
}

/**
 * Update Wishlist
 */
export function useUpdateWishlistMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      wishlistId,
      payload,
    }: {
      wishlistId: string;
      payload: UpdateWishlistPayload;
    }) => wishlistService.updateWishlist(wishlistId, payload),
    onSuccess: () => {
      toast.success("Wishlist updated");
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.WISHLISTS.ALL });
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to update wishlist");
    },
  });
}

/**
 * Delete Wishlist
 */
export function useDeleteWishlistMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (wishlistId: string) =>
      wishlistService.deleteWishlist(wishlistId),
    onSuccess: () => {
      toast.success("Wishlist removed");
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.WISHLISTS.ALL });
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to delete wishlist");
    },
  });
}

/**
 * Restore Soft-Deleted Wishlist
 */
export function useRestoreWishlistMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (wishlistId: string) =>
      wishlistService.restoreWishlist(wishlistId),
    onSuccess: () => {
      toast.success("Wishlist restored!");
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.WISHLISTS.ALL });
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to restore wishlist");
    },
  });
}
