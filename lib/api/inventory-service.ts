import { apiClient } from "./api-client";
import {
  StoreInventoryItem,
  StoreInventoryResponse,
} from "@/types/catalog";

export interface UpsertStoreInventoryDto {
  product_variant_id: string;
  stock_quantity: number;
  reserved_quantity?: number;
  low_stock_threshold?: number;
  is_available?: boolean;
}

export interface UpdateStoreInventoryDto {
  stock_quantity?: number;
  reserved_quantity?: number;
  low_stock_threshold?: number;
  is_available?: boolean;
}

export const DEFAULT_INVENTORY_LIMIT = 100;
const INVENTORY_CACHE_TTL_MS = 30_000;

interface CacheEntry {
  items: StoreInventoryItem[];
  timestamp: number;
}

class InventoryService {
  private inFlightRequests = new Map<string, Promise<StoreInventoryItem[]>>();
  private inventoryCache = new Map<string, CacheEntry>();

  public clearStoreCache(storeId?: string): void {
    if (!storeId) {
      this.inventoryCache.clear();
      this.inFlightRequests.clear();
      return;
    }
    for (const key of this.inventoryCache.keys()) {
      if (key.startsWith(`${storeId}:`)) {
        this.inventoryCache.delete(key);
      }
    }
    for (const key of this.inFlightRequests.keys()) {
      if (key.startsWith(`${storeId}:`)) {
        this.inFlightRequests.delete(key);
      }
    }
  }

  /**
   * List store inventory for dark store (deduplicated & capped at limit 100 by default)
   * GET /api/v1/stores/:storeId/inventory?page=1&limit=100
   */
  async getStoreInventory(
    storeId: string,
    params?: {
      page?: number;
      limit?: number;
      forceRefresh?: boolean;
      next?: NextFetchRequestConfig;
    }
  ): Promise<StoreInventoryItem[]> {
    if (!storeId) return [];

    const page = params?.page || 1;
    const limit = Math.min(params?.limit || DEFAULT_INVENTORY_LIMIT, DEFAULT_INVENTORY_LIMIT);
    const cacheKey = `${storeId}:${page}:${limit}`;

    // 1. Return cached result on client within TTL unless forceRefresh is requested
    if (!params?.forceRefresh && typeof window !== "undefined") {
      const cached = this.inventoryCache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < INVENTORY_CACHE_TTL_MS) {
        return cached.items;
      }
    }

    // 2. Deduplicate concurrent in-flight requests for the same store/page/limit
    const existing = this.inFlightRequests.get(cacheKey);
    if (existing) {
      return existing;
    }

    const requestPromise = (async (): Promise<StoreInventoryItem[]> => {
      try {
        const response = await apiClient.get<StoreInventoryResponse | StoreInventoryItem[]>(
          `/stores/${storeId}/inventory?page=${page}&limit=${limit}`,
          params?.next ? { next: params.next } : undefined
        );

        let items: StoreInventoryItem[] = [];
        if (Array.isArray(response)) {
          items = response;
        } else if (response && "data" in response && Array.isArray((response as any).data)) {
          items = (response as any).data;
        } else if (response && "inventory" in response && Array.isArray(response.inventory)) {
          items = response.inventory;
        }

        if (typeof window !== "undefined") {
          this.inventoryCache.set(cacheKey, { items, timestamp: Date.now() });
        }
        return items;
      } catch {
        return [];
      } finally {
        this.inFlightRequests.delete(cacheKey);
      }
    })();

    this.inFlightRequests.set(cacheKey, requestPromise);
    return requestPromise;
  }

  /**
   * Get store inventory mapped by product_variant_id for O(1) variant stock lookups
   */
  async getInventoryMap(
    storeId: string,
    nextConfig?: NextFetchRequestConfig
  ): Promise<Map<string, StoreInventoryItem>> {
    const list = await this.getStoreInventory(storeId, {
      page: 1,
      limit: DEFAULT_INVENTORY_LIMIT,
      next: nextConfig,
    });
    const map = new Map<string, StoreInventoryItem>();
    for (const item of list) {
      if (item.product_variant_id) {
        map.set(item.product_variant_id, item);
      }
    }
    return map;
  }

  /**
   * Set or Upsert store inventory for a variant
   * POST /api/v1/stores/:storeId/inventory
   */
  async setStoreInventory(
    storeId: string,
    body: UpsertStoreInventoryDto
  ): Promise<StoreInventoryItem> {
    const res = await apiClient.post<StoreInventoryItem, UpsertStoreInventoryDto>(
      `/stores/${storeId}/inventory`,
      body
    );
    this.clearStoreCache(storeId);
    return res;
  }

  /**
   * Update store inventory for a variant
   * PATCH /api/v1/stores/:storeId/inventory/:variantId
   */
  async updateStoreInventory(
    storeId: string,
    variantId: string,
    body: UpdateStoreInventoryDto
  ): Promise<StoreInventoryItem> {
    const res = await apiClient.patch<StoreInventoryItem, UpdateStoreInventoryDto>(
      `/stores/${storeId}/inventory/${variantId}`,
      body
    );
    this.clearStoreCache(storeId);
    return res;
  }

  /**
   * Soft-delete variant inventory from store
   * DELETE /api/v1/stores/:storeId/inventory/:variantId
   */
  async deleteStoreInventory(
    storeId: string,
    variantId: string
  ): Promise<{ success: boolean }> {
    const res = await apiClient.delete<{ success: boolean }>(
      `/stores/${storeId}/inventory/${variantId}`
    );
    this.clearStoreCache(storeId);
    return res;
  }

  /**
   * Permanent delete inventory (Admin)
   * DELETE /api/v1/stores/:storeId/inventory/:variantId/permanent
   */
  async permanentDeleteStoreInventory(
    storeId: string,
    variantId: string
  ): Promise<{ success: boolean }> {
    const res = await apiClient.delete<{ success: boolean }>(
      `/stores/${storeId}/inventory/${variantId}/permanent`
    );
    this.clearStoreCache(storeId);
    return res;
  }
}

export const inventoryService = new InventoryService();
