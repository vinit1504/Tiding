import { useQuery } from "@tanstack/react-query";
import { QUERY_KEYS } from "../query-keys";
import { catalogService, isUuid } from "@/lib/api/catalog-service";
import { PublicVariantDetail } from "@/types/catalog";

export function useVariantDetailQuery(
  variantId?: string | null,
  initialData?: PublicVariantDetail | null
) {
  const cleanId = variantId?.trim() || "";
  return useQuery<PublicVariantDetail | null>({
    queryKey: QUERY_KEYS.CATALOG.VARIANT(cleanId || "none"),
    queryFn: () => catalogService.getVariantById(cleanId),
    enabled: Boolean(cleanId && isUuid(cleanId)),
    initialData: initialData ?? undefined,
    staleTime: 1000 * 60 * 5,
  });
}
