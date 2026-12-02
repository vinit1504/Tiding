import { apiClient } from "./api-client";
import { API_ENDPOINTS } from "@/lib/constants/api-endpoints";
import {
  FindStoresByPincodeParams,
  FindStoresByPincodeResult,
  PincodeStoreItem,
  StoreAddressInfo,
  StoreDetail,
} from "@/types/store";

function formatStoreAddress(address?: StoreAddressInfo | string | null): string {
  if (!address) return "";
  if (typeof address === "string") return address;
  if (address.formatted_address) return address.formatted_address;
  return [
    address.address_line_1,
    address.address_line_2,
    address.area_name,
    address.city_name,
    address.state_name,
    address.pincode,
  ]
    .filter(Boolean)
    .join(", ");
}

function normalizePincodeStoreItem(raw: any): PincodeStoreItem | null {
  if (!raw || typeof raw !== "object") return null;
  const storeCore = raw.store && typeof raw.store === "object" ? raw.store : raw;
  const id = storeCore.id || storeCore.store_id || raw.store_id || raw.id;
  if (!id) return null;

  const address = raw.address ?? storeCore.address ?? null;
  const formattedAddress =
    raw.formatted_address ||
    storeCore.formatted_address ||
    formatStoreAddress(address);

  return {
    id: String(id),
    name: storeCore.name || storeCore.store_name || raw.name || "Tiding Store",
    code: storeCore.code || raw.code,
    store_type: storeCore.store_type || raw.store_type,
    status: storeCore.status || raw.status,
    is_active: storeCore.is_active ?? raw.is_active ?? true,
    is_open: raw.is_open ?? storeCore.is_open ?? true,
    is_serviceable: raw.is_serviceable ?? storeCore.is_serviceable ?? true,
    match_type: raw.match_type || storeCore.match_type,
    address,
    formatted_address: formattedAddress,
    latitude: storeCore.latitude ?? address?.latitude ?? raw.latitude ?? null,
    longitude: storeCore.longitude ?? address?.longitude ?? raw.longitude ?? null,
    settings: raw.settings ?? storeCore.settings ?? null,
    best_delivery: raw.best_delivery ?? raw.delivery ?? storeCore.best_delivery ?? null,
    service_areas: Array.isArray(raw.service_areas)
      ? raw.service_areas
      : Array.isArray(storeCore.service_areas)
      ? storeCore.service_areas
      : [],
  };
}

export class StoreService {
  /**
   * 1. GET /api/v1/stores/:storeId
   * Retrieve active dark store details and operational settings (including handling_fee)
   */
  async getStoreDetails(storeId: string): Promise<StoreDetail | null> {
    if (!storeId) return null;
    try {
      const res = await apiClient.get<StoreDetail | { data: StoreDetail } | null>(
        API_ENDPOINTS.STORES.DETAIL(storeId),
        null
      );
      if (res && typeof res === "object" && "data" in res && (res as any).data) {
        return (res as any).data;
      }
      return (res as StoreDetail) || null;
    } catch {
      return null;
    }
  }

  /**
   * 2. POST /api/v1/stores/by-pincode (Public / Customer)
   * Fetch active stores serving any area under a pincode or physically located in it.
   */
  async findStoresByPincode(
    params: FindStoresByPincodeParams
  ): Promise<FindStoresByPincodeResult> {
    const cleanPincode = params.pincode?.trim();
    const cleanPincodeId = params.pincode_id?.trim();

    if (!cleanPincode && !cleanPincodeId) {
      return { pincode: null, stores: [], total: 0 };
    }

    const body: Record<string, any> = {};
    if (cleanPincode) body.pincode = cleanPincode;
    if (cleanPincodeId) body.pincode_id = cleanPincodeId;
    if (params.store_type) body.store_type = params.store_type;
    if (params.only_open !== undefined) body.only_open = params.only_open;

    const json: any = await apiClient.post(API_ENDPOINTS.STORES.BY_PINCODE, body);
    const root = json?.data !== undefined ? json.data : json;

    const rawList: any[] = Array.isArray(root)
      ? root
      : Array.isArray(root?.stores)
      ? root.stores
      : Array.isArray(root?.items)
      ? root.items
      : [];

    const stores = rawList
      .map(normalizePincodeStoreItem)
      .filter((s): s is PincodeStoreItem => Boolean(s));

    const pincodeMeta =
      root?.pincode && typeof root.pincode === "object"
        ? root.pincode
        : cleanPincode
        ? { id: cleanPincodeId, code: cleanPincode }
        : null;

    return {
      pincode: pincodeMeta,
      stores,
      total: Number(root?.total ?? stores.length),
    };
  }

  /**
   * 3. POST /api/v1/stores/resolve-delivery (Public / Customer)
   * Resolves highest-priority open, delivery-enabled store by pincode, pincode_id, area_id, or lat/lng.
   */
  async resolveDelivery(params: {
    pincode?: string;
    pincode_id?: string;
    area_id?: string;
    latitude?: number;
    longitude?: number;
  }): Promise<any | null> {
    const payload: Record<string, any> = {};
    if (params.pincode) payload.pincode = params.pincode.trim();
    if (params.pincode_id) payload.pincode_id = params.pincode_id.trim();
    if (params.area_id) payload.area_id = params.area_id.trim();
    if (typeof params.latitude === "number" && typeof params.longitude === "number") {
      payload.latitude = params.latitude;
      payload.longitude = params.longitude;
    }
    if (Object.keys(payload).length === 0) return null;

    const json: any = await apiClient.post(API_ENDPOINTS.STORES.RESOLVE_DELIVERY, payload);
    return json?.data !== undefined ? json.data : json;
  }

  /**
   * 4. GET /api/v1/stores?pincode=... (Auth)
   * List stores filtered by pincode or pincode_id.
   */
  async getStores(params?: {
    pincode?: string;
    pincode_id?: string;
    page?: number;
    limit?: number;
  }): Promise<PincodeStoreItem[]> {
    try {
      const sp = new URLSearchParams();
      if (params?.pincode) sp.set("pincode", params.pincode.trim());
      if (params?.pincode_id) sp.set("pincode_id", params.pincode_id.trim());
      if (params?.page) sp.set("page", String(params.page));
      if (params?.limit) sp.set("limit", String(params.limit));

      const query = sp.toString();
      const endpoint = query ? `${API_ENDPOINTS.STORES.LIST}?${query}` : API_ENDPOINTS.STORES.LIST;
      const json: any = await apiClient.get(endpoint, []);
      const root = json?.data !== undefined ? json.data : json;
      const rawList: any[] = Array.isArray(root)
        ? root
        : Array.isArray(root?.stores)
        ? root.stores
        : Array.isArray(root?.items)
        ? root.items
        : [];
      return rawList
        .map(normalizePincodeStoreItem)
        .filter((s): s is PincodeStoreItem => Boolean(s));
    } catch {
      return [];
    }
  }
}

export const storeService = new StoreService();

