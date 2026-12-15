import { apiClient } from "./api-client";
import { API_ENDPOINTS } from "@/lib/constants/api-endpoints";
import {
  FindStoresByPincodeParams,
  FindStoresByPincodeResult,
  InitialStoreContextResponse,
  PincodeStoreItem,
  ResolveStoreLocationPayload,
  ResolveStoreLocationResponse,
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

  /**
   * 5. GET /api/v1/store/initial-context
   * Fetches configured default browsing store without hardcoding any store UUID.
   */
  async getInitialContext(
    nextConfig?: NextFetchRequestConfig
  ): Promise<InitialStoreContextResponse | null> {
    const parseInitial = (raw: any): InitialStoreContextResponse | null => {
      if (!raw || typeof raw !== "object") return null;
      const root = raw.data !== undefined ? raw.data : raw;
      const storeObj =
        root.browsingStore ||
        root.defaultStore ||
        root.store ||
        (root.id || root.storeId || root.store_id ? root : null);

      const browsingStoreId =
        root.browsingStoreId ||
        root.defaultStoreId ||
        root.browsing_store_id ||
        root.default_store_id ||
        storeObj?.id ||
        storeObj?.storeId ||
        storeObj?.store_id ||
        null;

      if (!browsingStoreId) return null;

      const browsingStoreName =
        root.browsingStoreName ||
        root.defaultStoreName ||
        root.browsing_store_name ||
        root.default_store_name ||
        storeObj?.name ||
        storeObj?.storeName ||
        storeObj?.store_name ||
        "Default Store";

      const addr = storeObj?.address ?? root.address ?? null;
      return {
        browsingStoreId: String(browsingStoreId),
        browsingStoreName: String(browsingStoreName),
        browsingStoreCode: storeObj?.code || root.code,
        browsingStoreAddress:
          storeObj?.formatted_address ||
          (addr ? formatStoreAddress(addr) : undefined),
        locationSelected: false,
        selectedStoreId: null,
        isServiceable: false,
        deliveryConfirmed: false,
      };
    };

    const reqOpts = nextConfig ? { next: nextConfig } : undefined;

    try {
      const res = await apiClient.get<any>(API_ENDPOINTS.STORE.INITIAL_CONTEXT, reqOpts);
      const parsed = parseInitial(res);
      if (parsed) return parsed;
    } catch (err: any) {
      if (err?.status !== 404) {
        // Continue to safe store list fallback below
      }
    }

    // Secondary fallback if mounted under /stores/initial-context
    try {
      const res = await apiClient.get<any>("/stores/initial-context", reqOpts);
      const parsed = parseInitial(res);
      if (parsed) return parsed;
    } catch {
      // ignore
    }

    // Last resort: query public active stores list dynamically (never hardcode UUID)
    const stores = await this.getStores({ page: 1, limit: 1 });
    if (stores.length > 0) {
      return {
        browsingStoreId: stores[0].id,
        browsingStoreName: stores[0].name,
        browsingStoreCode: stores[0].code,
        browsingStoreAddress: stores[0].formatted_address,
        locationSelected: false,
        selectedStoreId: null,
        isServiceable: false,
        deliveryConfirmed: false,
      };
    }

    return null;
  }

  /**
   * 6. POST /api/v1/store/resolve-location
   * Resolves actual serviceable store for a user-selected location.
   */
  async resolveLocation(
    payload: ResolveStoreLocationPayload
  ): Promise<ResolveStoreLocationResponse> {
    const body: Record<string, any> = {};
    if (typeof payload.latitude === "number" && Number.isFinite(payload.latitude)) {
      body.latitude = payload.latitude;
    }
    if (typeof payload.longitude === "number" && Number.isFinite(payload.longitude)) {
      body.longitude = payload.longitude;
    }
    if (payload.address?.trim()) {
      body.address = payload.address.trim();
    }
    if (payload.pincode?.trim()) {
      body.pincode = payload.pincode.trim();
    }
    if (payload.pincode_id?.trim()) {
      body.pincode_id = payload.pincode_id.trim();
    }
    if (payload.area_id?.trim()) {
      body.area_id = payload.area_id.trim();
    }

    const parseResolve = (raw: any): ResolveStoreLocationResponse => {
      const root = raw?.data !== undefined ? raw.data : raw;
      if (!root || typeof root !== "object") {
        return {
          selectedStoreId: null,
          selectedStoreName: null,
          isServiceable: false,
          deliveryConfirmed: false,
          deliveryEtaMinutes: 0,
          message: "Sorry, delivery is not available at this location.",
        };
      }

      const storeObj =
        root.selectedStore ||
        root.store ||
        (root.id || root.storeId || root.store_id ? root : null);

      const rawStoreId =
        root.selectedStoreId ??
        root.selected_store_id ??
        root.storeId ??
        root.store_id ??
        storeObj?.id ??
        storeObj?.storeId ??
        storeObj?.store_id ??
        null;

      const delivery = root.delivery;

      const isServiceable =
        root.isServiceable !== undefined
          ? Boolean(root.isServiceable)
          : root.is_serviceable !== undefined
          ? Boolean(root.is_serviceable)
          : root.serviceable !== undefined
          ? Boolean(root.serviceable)
          : Boolean(
              rawStoreId &&
                (delivery ||
                  !storeObj?.status ||
                  storeObj?.status === "ACTIVE")
            );

      const deliveryConfirmed =
        root.deliveryConfirmed !== undefined
          ? Boolean(root.deliveryConfirmed)
          : root.delivery_confirmed !== undefined
          ? Boolean(root.delivery_confirmed)
          : isServiceable;

      const etaRaw =
        delivery?.delivery_time_minutes ??
        delivery?.deliveryTimeMinutes ??
        root.deliveryEtaMinutes ??
        root.delivery_eta_minutes ??
        root.estimatedDeliveryMinutes ??
        storeObj?.settings?.preparation_time_minutes ??
        root.etaMinutes ??
        root.eta;

      const deliveryEtaMinutes =
        typeof etaRaw === "number" && Number.isFinite(etaRaw) && etaRaw > 0
          ? etaRaw
          : Number(etaRaw) > 0
          ? Number(etaRaw)
          : isServiceable
          ? 12
          : 0;

      const distanceRaw =
        delivery?.distance_km ??
        delivery?.distance ??
        root.distanceKm ??
        root.distance_km ??
        root.distance;

      const distanceKm =
        distanceRaw !== undefined &&
        distanceRaw !== null &&
        !Number.isNaN(Number(distanceRaw))
          ? Number(distanceRaw)
          : undefined;

      const addr = storeObj?.address ?? root.storeAddress ?? root.store_address;

      return {
        selectedStoreId: isServiceable && rawStoreId ? String(rawStoreId) : null,
        selectedStoreName:
          isServiceable && (root.selectedStoreName || storeObj?.name || storeObj?.storeName || storeObj?.store_name)
            ? String(
                root.selectedStoreName ||
                  storeObj?.name ||
                  storeObj?.storeName ||
                  storeObj?.store_name
              )
            : null,
        selectedStoreAddress:
          typeof addr === "string"
            ? addr
            : addr
            ? formatStoreAddress(addr)
            : storeObj?.formatted_address || undefined,
        storeCode: storeObj?.code || root.storeCode,
        storeType: storeObj?.store_type || root.storeType,
        isServiceable,
        deliveryConfirmed,
        deliveryEtaMinutes,
        distanceKm,
        message:
          root.message ||
          (!isServiceable
            ? "Sorry, delivery is not available at this location."
            : undefined),
        raw: root,
      };
    };

    try {
      const res = await apiClient.post<any>(API_ENDPOINTS.STORE.RESOLVE_LOCATION, body);
      return parseResolve(res);
    } catch (err: any) {
      // Fallback to /stores/resolve-delivery if backend mounts resolution there
      if (err?.status === 404 || err?.status === 400) {
        try {
          const res = await apiClient.post<any>(API_ENDPOINTS.STORES.RESOLVE_DELIVERY, body);
          return parseResolve(res);
        } catch (fallbackErr: any) {
          if (fallbackErr?.status === 404) {
            return {
              selectedStoreId: null,
              selectedStoreName: null,
              isServiceable: false,
              deliveryConfirmed: false,
              deliveryEtaMinutes: 0,
              message: "Sorry, delivery is not available at this location.",
            };
          }
          throw fallbackErr;
        }
      }
      throw err;
    }
  }
}

export const storeService = new StoreService();

