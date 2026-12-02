import { useQuery } from "@tanstack/react-query";
import { QUERY_KEYS } from "../query-keys";
import { DEFAULT_INVENTORY_LIMIT, inventoryService } from "@/lib/api/inventory-service";
import { StoreInventoryItem } from "@/types/catalog";

export function useStoreInventoryQuery(
  storeId: string,
  params?: { page?: number; limit?: number }
) {
  const normalizedParams = {
    page: params?.page ?? 1,
    limit: Math.min(params?.limit ?? DEFAULT_INVENTORY_LIMIT, DEFAULT_INVENTORY_LIMIT),
  };

  return useQuery<StoreInventoryItem[]>({
    queryKey: QUERY_KEYS.INVENTORY.STORE_INVENTORY(
      storeId,
      normalizedParams as Record<string, unknown>
    ),
    queryFn: async () => {
      if (!storeId) return [];
      return inventoryService.getStoreInventory(storeId, normalizedParams);
    },
    enabled: Boolean(storeId),
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
}
