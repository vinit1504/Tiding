export interface CatalogCategory {
  id: string;
  name: string;
  slug: string;
  description?: string;
  image_url?: string;
  image_public_id?: string;
  icon?: string;
  icon_url?: string;
  icon_public_id?: string;
  display_order?: number;
  is_active?: boolean;
  status?: string;
  deleted_at?: string | null;
  created_at?: string;
  updated_at?: string;
  seo_title?: string;
  seo_description?: string;
  meta_title?: string;
  meta_description?: string;
  itemCount?: number;
  subcategories?: CatalogSubcategory[];
}

export interface CatalogSubcategory {
  id: string;
  category_id: string;
  name: string;
  slug: string;
  description?: string;
  image_url?: string;
  image_public_id?: string;
  display_order?: number;
  is_active?: boolean;
  is_double_row?: boolean;
  itemCount?: number;
}

export interface CatalogBrand {
  id: string;
  name: string;
  slug: string;
  description?: string;
  website?: string;
  logo_url?: string;
  is_active?: boolean;
}

export interface ProductImageItem {
  id?: string;
  product_id?: string;
  variant_id?: string;
  image_url: string;
  image_public_id?: string;
  alt_text?: string | null;
  is_primary?: boolean;
  display_order?: number;
  created_at?: string;
  updated_at?: string;
}

export interface VariantAttributeItem {
  attribute_id?: string;
  attribute_name: string;
  attribute_code?: string;
  value_id?: string;
  value: string;
  display_value?: string;
}

export interface PublicVariantDetail {
  id: string;
  product_id: string;
  sku: string;
  barcode?: string | null;
  variant_name: string;
  slug?: string;
  mrp: string | number;
  selling_price: string | number;
  weight_in_grams?: number | null;
  is_default?: boolean;
  status?: "ACTIVE" | "INACTIVE" | "ARCHIVED" | string;
  created_at?: string;
  updated_at?: string;
  deleted_at?: string | null;
  attributes?: VariantAttributeItem[];
  images?: ProductImageItem[];
}

export interface ProductVariantItem {
  id: string;
  product_id?: string;
  sku: string;
  barcode?: string | null;
  variant_name: string;
  slug?: string;
  mrp: number;
  selling_price: number;
  cost_price?: number;
  weight_in_grams?: number | null;
  unit?: string;
  is_default?: boolean;
  status?: "ACTIVE" | "INACTIVE" | "ARCHIVED";
  image_url?: string;
  images?: ProductImageItem[];
  attributes?: VariantAttributeItem[];
  stock_quantity?: number;
  is_available?: boolean;
}

export interface CatalogProduct {
  id: string;
  subcategory_id: string;
  subcategory_name?: string;
  category_id?: string;
  category_name?: string;
  category_slug?: string;
  brand_id?: string;
  brand?: CatalogBrand | string;
  name: string;
  slug: string;
  description?: string;
  product_type?: "PACKAGED" | "FRESH" | "LOOSE";
  food_preference?: "VEG" | "NON_VEG" | "VEGAN" | "EGG";
  tags?: string[];
  images?: ProductImageItem[];
  image_url: string;
  variants?: ProductVariantItem[];
  is_active?: boolean;
  status?: string;
  deleted_at?: string | null;
  created_at?: string;
  updated_at?: string;
  seo_title?: string;
  seo_description?: string;
  meta_title?: string;
  meta_description?: string;
  default_variant?: any;
  selected_variant?: any;
  stock_quantity?: number;
  price: number;
  mrp: number;
  discountPercentage?: number;
  unit: string;
  stock: number;
  isAvailable: boolean;
  is_in_stock?: boolean;
  deliveryEtaMinutes?: number;
  rating?: number;
  ratingCount?: number;
}

export interface StoreInventoryItem {
  id?: string;
  store_id: string;
  product_variant_id: string;
  stock_quantity: number;
  reserved_quantity: number;
  low_stock_threshold: number;
  is_available: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface StoreInventoryResponse {
  store_id: string;
  inventory: StoreInventoryItem[];
  page?: number;
  limit?: number;
  total?: number;
}
