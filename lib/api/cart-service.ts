import { apiClient } from "./api-client";
import { API_ENDPOINTS } from "@/lib/constants/api-endpoints";
import { SITE_CONFIG } from "@/lib/constants/site-config";
import {
  CartItem,
  BackendCartItem,
  CartSummaryResponse,
  AddItemToCartPayload,
  UpdateCartItemQuantityPayload,
  EstimateShippingPayload,
  MergeGuestCartPayload,
  MergeGuestCartItemPayload,
  ApplyCouponPayload,
  CheckoutValidationResult,
  BillBreakdown,
} from "@/types/cart";

const GUEST_SESSION_KEY = "tiding_guest_session_id";

export function getOrCreateGuestSessionId(): string {
  if (typeof window === "undefined") return "guest_ssr_session";
  try {
    let sessionId = localStorage.getItem(GUEST_SESSION_KEY);
    if (!sessionId) {
      sessionId = `guest_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      localStorage.setItem(GUEST_SESSION_KEY, sessionId);
    }
    return sessionId;
  } catch {
    return `guest_fallback_${Date.now()}`;
  }
}

export function readStoredLocalCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem("tiding_cart");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function isLocalItemInBackendSummary(
  localItem: CartItem,
  backendItems: BackendCartItem[]
): boolean {
  if (!Array.isArray(backendItems) || backendItems.length === 0) return false;
  return backendItems.some((b) => {
    if (localItem.cartItemId && b.id && localItem.cartItemId === b.id) return true;
    const localVariant = localItem.variantId || localItem.id;
    if (localVariant && b.variant_id && localVariant === b.variant_id) return true;
    if (localVariant && b.id && localVariant === b.id) return true;
    if (
      !localItem.variantId &&
      localItem.productId &&
      b.product_id &&
      localItem.productId === b.product_id
    ) {
      return true;
    }
    return false;
  });
}

export function normalizeBackendCartItem(item: BackendCartItem): CartItem {
  const price = typeof item.current_selling_price !== "undefined"
    ? Number(item.current_selling_price)
    : Number(item.unit_price || 0);

  const mrp = Number(item.unit_price) > price ? Number(item.unit_price) : Math.round(price * 1.15);

  let cleanUnit = item.variant_name || "1 unit";
  if (item.variant_name) {
    const parenthesized = item.variant_name.match(/\(([^)]+)\)/);
    if (parenthesized && parenthesized[1]) {
      cleanUnit = parenthesized[1].trim();
    } else if (item.product_name && item.variant_name !== item.product_name) {
      const stripped = item.variant_name.replace(item.product_name, "").trim();
      if (stripped) cleanUnit = stripped;
    }
  }

  return {
    id: item.id || item.variant_id || item.product_id,
    cartItemId: item.id,
    productId: item.product_id,
    variantId: item.variant_id,
    name: item.product_name || item.variant_name || "Item",
    slug: item.product_slug || `product-${item.product_id}`,
    image_url:
      item.thumbnail_url ||
      "https://res.cloudinary.com/dktxfhq00/image/upload/v1790058895/tiding/avatars/xub5yhdvvd46adh8uoiv.png",
    unit: cleanUnit,
    price,
    mrp,
    quantity: Number(item.quantity || 1),
    maxStock: typeof item.available_stock === "number" ? item.available_stock : 20,
    customAttributes: item.custom_attributes,
    isSavedForLater: !!item.is_saved_for_later,
  };
}

export function parseCartSummaryToBreakdown(
  summary: CartSummaryResponse,
  handlingFee?: number
): BillBreakdown {
  const resolvedHandlingFee =
    typeof handlingFee === "number"
      ? handlingFee
      : typeof summary.handling_fee !== "undefined"
      ? Number(summary.handling_fee)
      : SITE_CONFIG.handlingFee;

  const itemTotal = Number(summary.subtotal || 0);
  const deliveryFee = Number(summary.shipping_total || 0);
  const couponDiscount = Number(summary.discount_total || 0);
  const freeThreshold = summary.free_shipping_threshold || SITE_CONFIG.freeDeliveryThreshold;
  const amountNeeded = Math.max(
    0,
    typeof summary.amount_needed_for_free_shipping === "number"
      ? summary.amount_needed_for_free_shipping
      : freeThreshold - itemTotal
  );

  let mrpTotal = 0;
  if (Array.isArray(summary.active_items)) {
    mrpTotal = summary.active_items.reduce((acc, it) => {
      const price = Number(it.current_selling_price ?? it.unit_price);
      const estMrp = Math.max(price, Number(it.unit_price));
      return acc + estMrp * Number(it.quantity);
    }, 0);
  }
  if (mrpTotal < itemTotal) mrpTotal = itemTotal;

  const discountTotal = Math.max(0, mrpTotal - itemTotal + couponDiscount);
  const grandTotal =
    Number(summary.grand_total) ||
    itemTotal + deliveryFee + (itemTotal > 0 ? resolvedHandlingFee : 0) - couponDiscount;

  return {
    itemTotal,
    mrpTotal,
    discountTotal,
    deliveryFee,
    handlingFee: itemTotal > 0 ? resolvedHandlingFee : 0,
    tipAmount: 0,
    couponDiscount,
    couponCode: summary.coupon_code || null,
    grandTotal: Math.max(0, grandTotal),
    freeDeliveryThreshold: freeThreshold,
    amountNeededForFreeDelivery: amountNeeded,
    deliveryPincode: summary.delivery_pincode || null,
  };
}

export class CartService {
  private inFlightSyncPromise: Promise<CartSummaryResponse> | null = null;

  /**
   * 1. GET /api/v1/cart/my
   * Fetch or auto-create customer active cart with financial breakdown and free shipping threshold progress.
   */
  async getMyCart(): Promise<CartSummaryResponse> {
    return apiClient.get<CartSummaryResponse>(API_ENDPOINTS.CART.MY);
  }

  /**
   * 2. POST /api/v1/cart/items
   * Adds SKU variant to active cart or increments quantity.
   */
  async addItem(payload: AddItemToCartPayload): Promise<CartSummaryResponse> {
    return apiClient.post<CartSummaryResponse, AddItemToCartPayload>(
      API_ENDPOINTS.CART.ITEMS,
      payload
    );
  }

  /**
   * 3. PATCH /api/v1/cart/items/:cartItemId
   * Updates quantity for a specific cart line item.
   */
  async updateItemQuantity(
    cartItemId: string,
    quantity: number
  ): Promise<CartSummaryResponse> {
    return apiClient.patch<CartSummaryResponse, UpdateCartItemQuantityPayload>(
      API_ENDPOINTS.CART.ITEM(cartItemId),
      { quantity }
    );
  }

  /**
   * 4. POST /api/v1/cart/items/:cartItemId/save-for-later
   * Moves item out of active checkout calculation into saved-for-later list.
   */
  async saveForLater(cartItemId: string): Promise<CartSummaryResponse> {
    return apiClient.post<CartSummaryResponse, Record<string, never>>(
      API_ENDPOINTS.CART.SAVE_FOR_LATER(cartItemId),
      {}
    );
  }

  /**
   * 5. POST /api/v1/cart/items/:cartItemId/move-to-cart
   * Moves item from saved-for-later list back into active checkout items.
   */
  async moveToCart(cartItemId: string): Promise<CartSummaryResponse> {
    return apiClient.post<CartSummaryResponse, Record<string, never>>(
      API_ENDPOINTS.CART.MOVE_TO_CART(cartItemId),
      {}
    );
  }

  /**
   * 6. POST /api/v1/cart/validate-checkout
   * Pre-flight verification checking for out-of-stock items and price fluctuations before order placement.
   */
  async validateCheckout(): Promise<CheckoutValidationResult> {
    return apiClient.post<CheckoutValidationResult, Record<string, never>>(
      API_ENDPOINTS.CART.VALIDATE_CHECKOUT,
      {}
    );
  }

  /**
   * 7. POST /api/v1/cart/estimate-shipping
   * Calculates delivery shipping charges and delivery threshold based on customer pincode.
   */
  async estimateShipping(deliveryPincode: string): Promise<CartSummaryResponse> {
    return apiClient.post<CartSummaryResponse, EstimateShippingPayload>(
      API_ENDPOINTS.CART.ESTIMATE_SHIPPING,
      { deliveryPincode }
    );
  }

  /**
   * 8. DELETE /api/v1/cart/items/:cartItemId
   * Removes an item from the cart.
   */
  async removeItem(cartItemId: string): Promise<CartSummaryResponse> {
    return apiClient.delete<CartSummaryResponse>(API_ENDPOINTS.CART.ITEM(cartItemId));
  }

  /**
   * 9. POST /api/v1/cart/clear
   * Empties all active checkout items from the cart.
   */
  async clearCart(): Promise<CartSummaryResponse> {
    return apiClient.post<CartSummaryResponse, Record<string, never>>(
      API_ENDPOINTS.CART.CLEAR,
      {}
    );
  }

  /**
   * 10. POST /api/v1/cart/merge
   * Merges anonymous guest session cart and local guest items into user account upon sign-in.
   * Falls back to POST /api/v1/cart/sync or item-by-item POST /api/v1/cart/items if any
   * local items are still missing from the backend active cart.
   */
  async mergeGuestCart(
    guestSessionId?: string,
    localItemsArg?: CartItem[]
  ): Promise<CartSummaryResponse> {
    if (this.inFlightSyncPromise) {
      return this.inFlightSyncPromise;
    }

    const syncTask = (async () => {
      const sessionId = guestSessionId || getOrCreateGuestSessionId();
      const localItems =
        Array.isArray(localItemsArg) && localItemsArg.length > 0
          ? localItemsArg
          : readStoredLocalCart();

      const itemsPayload: MergeGuestCartItemPayload[] = localItems
        .filter((it) => Number(it.quantity || 0) > 0 && Boolean(it.variantId || it.id))
        .map((it) => ({
          variantId: String(it.variantId || it.id),
          productId: it.productId ? String(it.productId) : undefined,
          quantity: Number(it.quantity || 1),
          ...(it.customAttributes ? { customAttributes: it.customAttributes } : {}),
        }));

      let summary: CartSummaryResponse | null = null;
      let mergeError: unknown = null;

      try {
        summary = await apiClient.post<CartSummaryResponse, MergeGuestCartPayload>(
          API_ENDPOINTS.CART.MERGE,
          {
            guestSessionId: sessionId,
            ...(itemsPayload.length > 0 ? { items: itemsPayload } : {}),
          }
        );
      } catch (err) {
        mergeError = err;
      }

      if (!summary || !Array.isArray(summary.active_items)) {
        try {
          summary = await this.getMyCart();
        } catch (getErr) {
          if (mergeError) throw mergeError;
          throw getErr;
        }
      }

      // Check whether every local guest item is now present in backend active_items
      const missingItems = localItems.filter(
        (it) =>
          Number(it.quantity || 0) > 0 &&
          Boolean(it.variantId || it.id) &&
          !isLocalItemInBackendSummary(it, summary?.active_items || [])
      );

      if (missingItems.length > 0) {
        // Attempt bulk /cart/sync first if backend supports it
        try {
          const syncPayload = missingItems.map((it) => ({
            variantId: String(it.variantId || it.id),
            productId: it.productId ? String(it.productId) : undefined,
            quantity: Number(it.quantity || 1),
            ...(it.customAttributes ? { customAttributes: it.customAttributes } : {}),
          }));
          const synced = await apiClient.post<
            CartSummaryResponse,
            { items: MergeGuestCartItemPayload[] }
          >(API_ENDPOINTS.CART.SYNC, { items: syncPayload });
          if (synced && Array.isArray(synced.active_items)) {
            summary = synced;
          }
        } catch {
          // Fallback to item-by-item POST /cart/items when /cart/sync isn't supported
        }

        const stillMissing = localItems.filter(
          (it) =>
            Number(it.quantity || 0) > 0 &&
            Boolean(it.variantId || it.id) &&
            !isLocalItemInBackendSummary(it, summary?.active_items || [])
        );

        let lastItemErr: unknown = null;
        for (const item of stillMissing) {
          const variantId = String(item.variantId || item.id);
          try {
            const addedSummary = await this.addItem({
              variantId,
              quantity: Number(item.quantity || 1),
              customAttributes: item.customAttributes,
            });
            if (addedSummary && Array.isArray(addedSummary.active_items)) {
              summary = addedSummary;
            }
          } catch (itemErr) {
            lastItemErr = itemErr;
          }
        }

        if (stillMissing.length > 0) {
          try {
            summary = await this.getMyCart();
          } catch {
            if (lastItemErr) throw lastItemErr;
          }
          if ((!summary?.active_items || summary.active_items.length === 0) && lastItemErr) {
            throw lastItemErr;
          }
        }
      }

      if (!summary) {
        throw mergeError || new Error("Unable to synchronize cart with server.");
      }

      return summary;
    })();

    this.inFlightSyncPromise = syncTask;
    try {
      return await syncTask;
    } finally {
      this.inFlightSyncPromise = null;
    }
  }

  /**
   * 11. POST /api/v1/cart/apply-coupon
   * Applies promotional discount coupon and recalculates grand total.
   */
  async applyCoupon(couponCode: string): Promise<CartSummaryResponse> {
    return apiClient.post<CartSummaryResponse, ApplyCouponPayload>(
      API_ENDPOINTS.CART.APPLY_COUPON,
      { couponCode: couponCode.trim().toUpperCase() }
    );
  }

  /**
   * 12. POST /api/v1/cart/remove-coupon
   * Removes applied coupon code and restores standard grand total.
   */
  async removeCoupon(): Promise<CartSummaryResponse> {
    return apiClient.post<CartSummaryResponse, Record<string, never>>(
      API_ENDPOINTS.CART.REMOVE_COUPON,
      {}
    );
  }
}

export const cartService = new CartService();
