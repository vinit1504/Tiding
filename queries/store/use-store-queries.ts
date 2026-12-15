"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { storeService } from "@/lib/api/store-service";
import { QUERY_KEYS } from "@/queries/query-keys";
import {
  FindStoresByPincodeParams,
  FindStoresByPincodeResult,
  InitialStoreContextResponse,
  PincodeStoreItem,
  StoreDetail,
} from "@/types/store";

export function useInitialStoreContextQuery() {
  return useQuery<InitialStoreContextResponse | null>({
    queryKey: QUERY_KEYS.STORES.INITIAL_CONTEXT(),
    queryFn: () => storeService.getInitialContext(),
    staleTime: 1000 * 60 * 10, // 10 minutes
    retry: 1,
  });
}

export function useStoreDetailsQuery(storeId?: string | null) {
  return useQuery<StoreDetail | null>({
    queryKey: QUERY_KEYS.STORES.DETAIL(storeId || ""),
    queryFn: () => (storeId ? storeService.getStoreDetails(storeId) : Promise.resolve(null)),
    enabled: !!storeId,
    staleTime: 1000 * 60 * 5, // 5 minutes cache
  });
}

export function useStoresByPincodeQuery(
  params: FindStoresByPincodeParams,
  enabled = true
) {
  const cleanPincode = params.pincode?.trim() || "";
  const cleanPincodeId = params.pincode_id?.trim() || "";
  const canQuery = enabled && Boolean(cleanPincode || cleanPincodeId);

  return useQuery<FindStoresByPincodeResult>({
    queryKey: QUERY_KEYS.STORES.BY_PINCODE({
      pincode: cleanPincode,
      pincode_id: cleanPincodeId,
      store_type: params.store_type,
      only_open: params.only_open,
    }),
    queryFn: () =>
      storeService.findStoresByPincode({
        pincode: cleanPincode || undefined,
        pincode_id: cleanPincodeId || undefined,
        store_type: params.store_type,
        only_open: params.only_open,
      }),
    enabled: canQuery,
    staleTime: 1000 * 60 * 2,
    retry: 1,
  });
}

export function useStoresListQuery(params?: {
  pincode?: string;
  pincode_id?: string;
  page?: number;
  limit?: number;
}) {
  return useQuery<PincodeStoreItem[]>({
    queryKey: QUERY_KEYS.STORES.LIST(params as Record<string, unknown>),
    queryFn: () => storeService.getStores(params),
    enabled: Boolean(params?.pincode || params?.pincode_id),
    staleTime: 1000 * 60 * 2,
  });
}

export function useResolveDeliveryByPincodeMutation() {
  return useMutation({
    mutationFn: (params: { pincode?: string; pincode_id?: string; area_id?: string }) =>
      storeService.resolveDelivery(params),
  });
}


