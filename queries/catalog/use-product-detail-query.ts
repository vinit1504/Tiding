import { useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { activeStoreIdAtom } from "@/stores/location-atom";
import { Product } from "@/types/product";
import { catalogService, isUuid } from "@/lib/api/catalog-service";

export function useProductDetailQuery(
  slug: string,
  variantId?: string,
  initialData?: Product | null
) {
  const activeStoreId = useAtomValue(activeStoreIdAtom);
  const storeId = activeStoreId && isUuid(activeStoreId) ? activeStoreId : undefined;

  return useQuery<Product | null>({
    queryKey: ["catalog", "product", slug, storeId || "pending", variantId || "default"],
    queryFn: async () => {
      const product = await catalogService.getProductByIdOrSlug(slug, storeId, variantId);
      return (product as Product) || null;
    },
    enabled: Boolean(slug) && Boolean(storeId),
    initialData: initialData ?? undefined,
    staleTime: 0,
    refetchOnMount: true,
  });
}
