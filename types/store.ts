export interface StoreSettings {
  id: string;
  store_id: string;
  handling_fee: string | number;
  minimum_order_amount: string | number;
  maximum_order_amount: string | number;
  delivery_radius_km: string | number;
  preparation_time_minutes?: number;
  is_delivery_enabled?: boolean;
  is_pickup_enabled?: boolean;
  is_cod_enabled?: boolean;
  cod_enabled?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface StoreAddressInfo {
  id?: string;
  store_id?: string;
  address_line_1?: string;
  address_line_2?: string | null;
  landmark?: string | null;
  area_id?: string | null;
  area_name?: string | null;
  city_id?: string | null;
  city_name?: string | null;
  state_id?: string | null;
  state_name?: string | null;
  pincode_id?: string | null;
  pincode?: string | null;
  formatted_address?: string | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
}

export interface StoreDeliveryInfo {
  area_id?: string;
  area_name?: string;
  service_area_id?: string;
  delivery_time_minutes?: number;
  estimated_delivery_minutes?: number;
  delivery_fee?: number | string;
  min_order_amount?: number | string;
  free_delivery_above?: number | string;
  is_free_delivery?: boolean;
  distance_km?: number;
  priority?: number;
}

export interface StoreServiceAreaItem {
  id?: string;
  area_id?: string;
  area_name?: string;
  area_slug?: string;
  service_area_id?: string;
  pincode_id?: string;
  pincode?: string;
  delivery_time_minutes?: number;
  delivery_fee?: number | string;
  priority?: number;
  is_active?: boolean;
}

export interface PincodeStoreItem {
  id: string;
  name: string;
  code?: string;
  store_type?: string;
  status?: string;
  is_active?: boolean;
  is_open?: boolean;
  is_serviceable?: boolean;
  match_type?: "service_area" | "store_address" | "both" | string;
  address?: StoreAddressInfo | string | null;
  formatted_address?: string;
  latitude?: number | string | null;
  longitude?: number | string | null;
  settings?: StoreSettings | null;
  best_delivery?: StoreDeliveryInfo | null;
  service_areas?: StoreServiceAreaItem[];
}

export interface FindStoresByPincodeParams {
  pincode?: string;
  pincode_id?: string;
  store_type?: string;
  only_open?: boolean;
}

export interface FindStoresByPincodeResult {
  pincode?: {
    id?: string;
    code?: string;
    city_name?: string;
    state_name?: string;
  } | null;
  stores: PincodeStoreItem[];
  total: number;
}

export interface StoreDetail {
  id: string;
  name: string;
  code: string;
  is_active: boolean;
  address?: string | StoreAddressInfo | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
  settings?: StoreSettings | null;
}

export interface InitialStoreContextResponse {
  browsingStoreId: string;
  browsingStoreName: string;
  browsingStoreCode?: string;
  browsingStoreAddress?: string;
  locationSelected: false;
  selectedStoreId: null;
  isServiceable: false;
  deliveryConfirmed: false;
}

export interface ResolveStoreLocationPayload {
  latitude?: number;
  longitude?: number;
  address?: string;
  pincode?: string;
  pincode_id?: string;
  area_id?: string;
}

export interface ResolveStoreLocationResponse {
  selectedStoreId: string | null;
  selectedStoreName: string | null;
  selectedStoreAddress?: string;
  storeCode?: string;
  storeType?: string;
  isServiceable: boolean;
  deliveryConfirmed: boolean;
  deliveryEtaMinutes: number;
  distanceKm?: number;
  message?: string;
  raw?: unknown;
}

