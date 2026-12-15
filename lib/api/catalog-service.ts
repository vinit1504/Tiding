import { apiClient } from "./api-client";
import {
  CatalogCategory,
  CatalogSubcategory,
  CatalogBrand,
  CatalogProduct,
  PublicVariantDetail,
} from "@/types/catalog";
import { API_ENDPOINTS } from "@/lib/constants/api-endpoints";

import {
  isPublishableCategory,
  isPublishableProduct,
} from "@/lib/seo/metadata";

export interface GetCategoriesParams {
  page?: number;
  limit?: number;
  is_active?: boolean;
  next?: NextFetchRequestConfig;
}

export interface GetSubcategoriesParams {
  category_id?: string;
  is_double_row?: boolean;
  page?: number;
  limit?: number;
  next?: NextFetchRequestConfig;
}

export interface GetBrandsParams {
  page?: number;
  limit?: number;
  next?: NextFetchRequestConfig;
}

export interface GetCatalogProductsParams {
  page?: number;
  limit?: number;
  search?: string;
  food_preference?: string;
  category_id?: string;
  categoryId?: string;
  subcategory_id?: string;
  subcategoryId?: string;
  brand_id?: string;
  brandId?: string;
  store_id?: string;
  storeId?: string;
  area_id?: string;
  in_stock_only?: boolean;
  next?: NextFetchRequestConfig;
}

export const CATEGORY_SLUG_ALIASES: Record<string, string> = {
  "dairy-breakfast": "dairy-bread-eggs",
  "fruits-vegetables": "vegetables-fruits",
  vegetables: "vegetables-fruits",
  fruits: "vegetables-fruits",
  staples: "atta-rice-dal",
  "bakery-breads": "bakery-biscuits",
  beverages: "cold-drinks-juices",
  "tea-coffee": "tea-coffee-health-drinks",
  snacks: "snacks-munchies",
};

export function isUuid(val?: string | null): boolean {
  if (!val || typeof val !== "string") return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val.trim());
}

function extractFirstImageUrl(images?: any[]): string {
  if (!Array.isArray(images) || images.length === 0) return "";
  const primary = images.find((img: any) => img?.is_primary && img?.image_url);
  if (primary?.image_url) return String(primary.image_url);
  const first = images[0];
  if (typeof first === "string") return first;
  return first?.image_url ? String(first.image_url) : "";
}

/**
 * Resolve effective stock and availability from catalog fields and optional store inventory map.
 * Keeps explicit in-stock catalog values so stale or mismatched /stores/:id/inventory rows
 * cannot falsely downgrade an in-stock item to Out of Stock.
 */
function resolveStockWithInventory(
  catalogStock: number,
  catalogExplicitInStock: boolean,
  invEntry: any | null | undefined
): { useInv: boolean; invStock: number; invAvailable: boolean } {
  if (!invEntry) {
    return { useInv: false, invStock: catalogStock, invAvailable: catalogExplicitInStock };
  }
  const invStock = Math.max(
    0,
    Number(invEntry.stock_quantity ?? 0) - Number(invEntry.reserved_quantity ?? 0)
  );
  const invAvailable = invEntry.is_available !== false && invStock > 0;
  const keepCatalog = catalogExplicitInStock && Number.isFinite(catalogStock) && catalogStock > 0 && !invAvailable;
  return { useInv: !keepCatalog, invStock, invAvailable };
}

// Normalizer for converting raw backend product to clean CatalogProduct
export function normalizeProduct(item: any, inventoryMap?: Map<string, any>): CatalogProduct {
  const selectedVariant = item.selected_variant || null;
  const defVariant = selectedVariant || item.default_variant || (Array.isArray(item.variants) && item.variants[0]) || null;
  const sellingPrice = Number(
    defVariant?.selling_price ?? item.selling_price ?? item.price ?? 0
  );
  const mrp = Number(
    defVariant?.mrp ?? item.mrp ?? sellingPrice
  );
  const discountPercentage =
    mrp > sellingPrice
      ? Math.round(((mrp - sellingPrice) / mrp) * 100)
      : Number(item.discountPercentage || 0);
  const unit =
    defVariant?.variant_name ||
    defVariant?.unit ||
    item.unit ||
    "1 pack";

  // Check live dark store inventory if available for default variant
  const defaultVariantInv = defVariant?.id && inventoryMap ? inventoryMap.get(defVariant.id) : null;
  const catalogRawStock = Number(defVariant?.stock_quantity ?? item.stock_quantity ?? item.stock ?? 100);
  const catalogRawAvailable =
    defVariant?.is_in_stock ?? defVariant?.is_available ?? item.is_in_stock ?? item.is_available ?? item.isAvailable ?? true;
  const defaultInvResolved = resolveStockWithInventory(
    catalogRawStock,
    defVariant?.is_in_stock === true || item.is_in_stock === true,
    defaultVariantInv
  );

  const rawStock = defaultInvResolved.useInv ? defaultInvResolved.invStock : catalogRawStock;
  const rawAvailable = defaultInvResolved.useInv ? defaultInvResolved.invAvailable : catalogRawAvailable;

  const stock = isNaN(rawStock) ? 100 : rawStock > 0 ? rawStock : (rawAvailable ? 100 : 0);
  const isAvailable = rawAvailable !== false && (defVariant?.is_in_stock !== false && item.is_in_stock !== false);

  const variantFallbackImg = Array.isArray(item.variants)
    ? item.variants
      .map((v: any) => v?.image_url || v?.image || extractFirstImageUrl(v?.images))
      .find(Boolean) || ""
    : "";

  const imageUrl =
    extractFirstImageUrl(item.images) ||
    item.image_url ||
    defVariant?.image_url ||
    defVariant?.image ||
    extractFirstImageUrl(defVariant?.images) ||
    variantFallbackImg ||
    "";

  const normalizedVariants = item.variants?.map((v: any) => {
    const vInv = v.id && inventoryMap ? inventoryMap.get(v.id) : null;
    const vCatalogStock =
      v.stock_quantity !== undefined && v.stock_quantity !== null && !isNaN(Number(v.stock_quantity))
        ? Number(v.stock_quantity)
        : v.stock !== undefined && v.stock !== null && !isNaN(Number(v.stock))
          ? Number(v.stock)
          : stock;
    const vInvResolved = resolveStockWithInventory(vCatalogStock, v.is_in_stock === true, vInv);

    const vStock = Math.max(0, vInvResolved.useInv ? vInvResolved.invStock : vCatalogStock);
    const vAvail = vInvResolved.useInv
      ? vInvResolved.invAvailable
      : (v.is_in_stock !== false && v.is_available !== false && v.isAvailable !== false && v.status !== "INACTIVE") && (vStock > 0 || isAvailable);

    const vMatch = (item.selected_variant?.id === v.id ? item.selected_variant : item.default_variant?.id === v.id ? item.default_variant : null);
    const vAttrs = Array.isArray(v.attributes) && v.attributes.length > 0
      ? v.attributes
      : Array.isArray(vMatch?.attributes) && vMatch.attributes.length > 0
        ? vMatch.attributes
        : [{ attribute_name: "Pack Size", value: v.variant_name || v.unit || unit }];

    const vImageUrl =
      v.image_url ||
      v.image ||
      (Array.isArray(v.images) && (v.images.find((img: any) => img?.is_primary)?.image_url || v.images[0]?.image_url || (typeof v.images[0] === "string" ? v.images[0] : null))) ||
      vMatch?.image_url;
    const vImages = Array.isArray(v.images) && v.images.length > 0
      ? v.images
      : Array.isArray(vMatch?.images) && vMatch.images.length > 0
        ? vMatch.images
        : (vImageUrl ? [{ image_url: vImageUrl, is_primary: true }] : []);

    return {
      id: v.id,
      product_id: v.product_id || vMatch?.product_id || item.id,
      sku: v.sku || vMatch?.sku,
      barcode: v.barcode ?? vMatch?.barcode ?? null,
      slug: v.slug || vMatch?.slug,
      name: v.variant_name || v.name || v.unit || unit,
      variant_name: v.variant_name || v.unit || unit,
      full_name: v.full_name || v.variant_name || vMatch?.variant_name,
      mrp: Number(v.mrp || mrp),
      selling_price: Number(v.selling_price || sellingPrice),
      price: Number(v.selling_price || sellingPrice),
      weight_in_grams: v.weight_in_grams ?? vMatch?.weight_in_grams,
      is_default: v.is_default ?? vMatch?.is_default,
      status: v.status || vMatch?.status,
      unit: v.unit || v.variant_name || unit,
      stock: vStock > 0 ? vStock : (vAvail ? 100 : 0),
      stock_quantity: vStock > 0 ? vStock : (vAvail ? 100 : 0),
      isAvailable: vAvail,
      is_available: vAvail,
      is_in_stock: vAvail,
      attributes: vAttrs,
      image_url: vImageUrl || imageUrl,
      images: vImages.length > 0 ? vImages : (imageUrl ? [{ image_url: imageUrl, is_primary: true }] : []),
    };
  });

  const normalizedDefaultVariant = defVariant ? {
    id: defVariant.id,
    product_id: defVariant.product_id || item.id,
    sku: defVariant.sku,
    barcode: defVariant.barcode ?? null,
    slug: defVariant.slug,
    name: defVariant.variant_name || defVariant.name || unit,
    variant_name: defVariant.variant_name || unit,
    full_name: defVariant.full_name || defVariant.variant_name,
    unit: defVariant.unit || unit,
    price: sellingPrice,
    selling_price: sellingPrice,
    mrp: mrp,
    weight_in_grams: defVariant.weight_in_grams,
    is_default: defVariant.is_default,
    status: defVariant.status,
    discountPercentage,
    stock,
    stock_quantity: stock,
    isAvailable,
    is_available: isAvailable,
    is_in_stock: isAvailable,
    attributes: defVariant.attributes || [{ attribute_name: "Pack Size", value: defVariant.variant_name || unit }],
    image_url: defVariant.image_url || defVariant.image || extractFirstImageUrl(defVariant.images) || imageUrl,
    images: Array.isArray(defVariant.images) && defVariant.images.length > 0 ? defVariant.images : (defVariant.image_url ? [{ image_url: defVariant.image_url, is_primary: true }] : []),
  } : undefined;

  const normalizedSelectedVariant = item.selected_variant ? {
    id: item.selected_variant.id,
    product_id: item.selected_variant.product_id || item.id,
    sku: item.selected_variant.sku,
    barcode: item.selected_variant.barcode ?? null,
    slug: item.selected_variant.slug,
    name: item.selected_variant.variant_name || item.selected_variant.name || unit,
    variant_name: item.selected_variant.variant_name || unit,
    full_name: item.selected_variant.full_name || item.selected_variant.variant_name,
    unit: item.selected_variant.unit || item.selected_variant.variant_name || unit,
    price: Number(item.selected_variant.selling_price ?? sellingPrice),
    selling_price: Number(item.selected_variant.selling_price ?? sellingPrice),
    mrp: Number(item.selected_variant.mrp ?? mrp),
    weight_in_grams: item.selected_variant.weight_in_grams,
    is_default: item.selected_variant.is_default,
    status: item.selected_variant.status,
    stock: item.selected_variant.stock_quantity !== undefined && item.selected_variant.stock_quantity !== null && !isNaN(Number(item.selected_variant.stock_quantity))
      ? Number(item.selected_variant.stock_quantity)
      : stock,
    stock_quantity: item.selected_variant.stock_quantity !== undefined && item.selected_variant.stock_quantity !== null && !isNaN(Number(item.selected_variant.stock_quantity))
      ? Number(item.selected_variant.stock_quantity)
      : stock,
    isAvailable: item.selected_variant.is_in_stock !== false && item.selected_variant.is_available !== false && isAvailable,
    is_available: item.selected_variant.is_in_stock !== false && item.selected_variant.is_available !== false && isAvailable,
    is_in_stock: item.selected_variant.is_in_stock !== false && item.selected_variant.is_available !== false && isAvailable,
    attributes: item.selected_variant.attributes || [{ attribute_name: "Pack Size", value: item.selected_variant.variant_name || unit }],
    image_url: item.selected_variant.image_url || item.selected_variant.image || extractFirstImageUrl(item.selected_variant.images) || imageUrl,
    images: Array.isArray(item.selected_variant.images) && item.selected_variant.images.length > 0 ? item.selected_variant.images : (item.selected_variant.image_url ? [{ image_url: item.selected_variant.image_url, is_primary: true }] : []),
  } : undefined;

  const rawRating = Number(item.rating ?? item.average_rating ?? 0);
  const rawRatingCount = Number(
    item.ratingCount ?? item.rating_count ?? item.reviews_count ?? item.review_count ?? 0
  );

  return {
    id: item.id,
    name: item.name,
    slug: item.slug,
    brand: item.brand_name || (typeof item.brand === "string" ? item.brand : item.brand?.name) || "Tiding",
    subcategory_id: item.subcategoryId || item.subcategory_id || item.subcategory?.id || "",
    subcategory_name: item.subcategory_name || item.subcategory?.name || "",
    category_id: item.categoryId || item.category_id || item.category?.id || "",
    category_name: item.category_name || item.category?.name || "",
    category_slug: item.category_slug || item.category?.slug || "",
    description: item.description || "",
    food_preference: item.food_preference,
    product_type: item.product_type,
    tags: Array.isArray(item.tags) ? item.tags : [],
    image_url: imageUrl,
    images: Array.isArray(item.images) && item.images.length > 0
      ? item.images
      : imageUrl
        ? [{ image_url: imageUrl, is_primary: true }]
        : [],
    price: Number.isFinite(sellingPrice) ? sellingPrice : 0,
    mrp: Number.isFinite(mrp) ? mrp : sellingPrice,
    discountPercentage,
    unit,
    stock,
    stock_quantity: stock,
    isAvailable,
    is_in_stock: isAvailable,
    is_active: item.is_active,
    status: item.status,
    deleted_at: item.deleted_at,
    created_at: item.created_at,
    updated_at: item.updated_at,
    seo_title: item.seo_title,
    seo_description: item.seo_description,
    meta_title: item.meta_title,
    meta_description: item.meta_description,
    deliveryEtaMinutes: item.deliveryEtaMinutes || 8,
    rating: Number.isFinite(rawRating) && rawRating > 0 ? rawRating : undefined,
    ratingCount:
      Number.isFinite(rawRatingCount) && rawRatingCount > 0
        ? rawRatingCount
        : undefined,
    default_variant: normalizedDefaultVariant,
    selected_variant: normalizedSelectedVariant,
    variants: (normalizedVariants && normalizedVariants.length > 0) ? normalizedVariants : (normalizedDefaultVariant ? [normalizedDefaultVariant] : []),
  };
}

class CatalogService {
  /**
   * Fetch all active root categories from backend API
   * GET /api/v1/catalog/categories
   */
  async getCategories(params?: GetCategoriesParams): Promise<CatalogCategory[]> {
    const searchParams = new URLSearchParams();
    searchParams.append("page", String(params?.page || 1));
    searchParams.append("limit", String(params?.limit || 100));
    searchParams.append("is_active", String(params?.is_active ?? true));

    try {
      const res = await apiClient.get<CatalogCategory[]>(
        `/catalog/categories?${searchParams.toString()}`,
        params?.next ? { next: params.next } : undefined
      );
      return Array.isArray(res) ? res : [];
    } catch {
      return [];
    }
  }

  /**
   * Fetch all active published categories across pages (for SSR, navigation, and sitemaps)
   */
  async getAllActiveCategories(
    nextConfig?: NextFetchRequestConfig
  ): Promise<CatalogCategory[]> {
    const all: CatalogCategory[] = [];
    const seen = new Set<string>();
    for (let page = 1; page <= 10; page++) {
      const batch = await this.getCategories({
        page,
        limit: 100,
        is_active: true,
        next: nextConfig,
      });
      if (!batch.length) break;
      let added = 0;
      for (const cat of batch) {
        if (isPublishableCategory(cat) && !seen.has(cat.id)) {
          seen.add(cat.id);
          all.push(cat);
          added++;
        }
      }
      if (batch.length < 100 || added === 0) break;
    }
    return all;
  }

  /**
   * Resolve category for SSR with explicit found/not_found/error distinction
   */
  async getCategoryForSsr(
    slugOrId: string,
    nextConfig: NextFetchRequestConfig = { revalidate: 120 }
  ): Promise<
    | {
      status: "found";
      category: CatalogCategory;
      canonicalSlug: string;
      redirectedFromAlias: boolean;
    }
    | { status: "not_found" }
    | { status: "error" }
  > {
    if (!slugOrId) return { status: "not_found" };

    try {
      if (isUuid(slugOrId)) {
        const res = await apiClient.get<CatalogCategory>(
          `/catalog/categories/${slugOrId}`,
          { next: nextConfig }
        );
        if (!res || !isPublishableCategory(res)) {
          return { status: "not_found" };
        }
        return {
          status: "found",
          category: res,
          canonicalSlug: res.slug,
          redirectedFromAlias: res.slug !== slugOrId,
        };
      }

      const res = await apiClient.get<CatalogCategory[]>(
        `/catalog/categories?page=1&limit=100&is_active=true`,
        { next: nextConfig }
      );
      if (!Array.isArray(res)) {
        return { status: "error" };
      }

      const activeCategories = res.filter(isPublishableCategory);
      const exact = activeCategories.find(
        (c) => c.slug === slugOrId || c.id === slugOrId
      );
      if (exact) {
        return {
          status: "found",
          category: exact,
          canonicalSlug: exact.slug,
          redirectedFromAlias: false,
        };
      }

      const aliasTarget = CATEGORY_SLUG_ALIASES[slugOrId];
      if (aliasTarget) {
        const aliasMatch = activeCategories.find((c) => c.slug === aliasTarget);
        if (aliasMatch) {
          return {
            status: "found",
            category: aliasMatch,
            canonicalSlug: aliasMatch.slug,
            redirectedFromAlias: aliasMatch.slug !== slugOrId,
          };
        }
      }

      return { status: "not_found" };
    } catch (err: any) {
      if (err?.status === 404) {
        return { status: "not_found" };
      }
      return { status: "error" };
    }
  }

  /**
   * Fetch category by ID or slug from backend API
   * GET /api/v1/catalog/categories/:id
   */
  async getCategoryById(
    id: string,
    nextConfig?: NextFetchRequestConfig
  ): Promise<CatalogCategory | null> {
    try {
      if (isUuid(id)) {
        return await apiClient.get<CatalogCategory>(
          `/catalog/categories/${id}`,
          nextConfig ? { next: nextConfig } : undefined
        );
      }
      const all = await this.getCategories({ limit: 100, next: nextConfig });
      return all.find((c) => c.slug === id || c.id === id) || null;
    } catch {
      return null;
    }
  }

  /**
   * Fetch paginated subcategories by category ID from backend API
   * GET /api/v1/catalog/subcategories?category_id=...&page=...&limit=20
   */
  async getSubcategoriesPaginated(
    params: GetSubcategoriesParams
  ): Promise<{
    data: CatalogSubcategory[];
    meta?: {
      pagination?: {
        page: number;
        limit: number;
        totalItems: number;
        totalPages: number;
        hasNextPage: boolean;
        hasPreviousPage: boolean;
      };
    };
  }> {
    const searchParams = new URLSearchParams();
    if (params.category_id && isUuid(params.category_id)) {
      searchParams.append("category_id", params.category_id);
    }
    if (params.is_double_row !== undefined) {
      searchParams.append("is_double_row", String(params.is_double_row));
    }
    searchParams.append("page", String(params.page || 1));
    searchParams.append("limit", String(params.limit || 20));

    try {
      const res = await apiClient.getWithMeta<CatalogSubcategory[]>(
        `/catalog/subcategories?${searchParams.toString()}`,
        params.next ? { next: params.next } : undefined
      );
      return {
        data: Array.isArray(res.data) ? res.data : [],
        meta: res.meta,
      };
    } catch {
      return { data: [] };
    }
  }

  /**
   * Fetch subcategories by category ID from backend API
   * GET /api/v1/catalog/subcategories?category_id=...
   */
  async getSubcategories(params: GetSubcategoriesParams): Promise<CatalogSubcategory[]> {
    const res = await this.getSubcategoriesPaginated(params);
    return res.data;
  }

  /**
   * Fetch subcategory by ID from backend API
   * GET /api/v1/catalog/subcategories/:id
   */
  async getSubcategoryById(id: string): Promise<CatalogSubcategory | null> {
    try {
      return await apiClient.get<CatalogSubcategory>(`/catalog/subcategories/${id}`);
    } catch {
      return null;
    }
  }

  /**
   * Fetch brands from backend API
   * GET /api/v1/catalog/brands
   */
  async getBrands(params?: GetBrandsParams): Promise<CatalogBrand[]> {
    const searchParams = new URLSearchParams();
    searchParams.append("page", String(params?.page || 1));
    searchParams.append("limit", String(params?.limit || 50));

    try {
      const res = await apiClient.get<CatalogBrand[]>(
        `/catalog/brands?${searchParams.toString()}`
      );
      return Array.isArray(res) ? res : [];
    } catch {
      return [];
    }
  }

  /**
   * Fetch products by category, subcategory, brand and store inventory from backend API
   * GET /api/v1/catalog/products
   */
  async getProducts(params?: GetCatalogProductsParams): Promise<CatalogProduct[]> {
    const query = new URLSearchParams();
    query.append("page", String(params?.page || 1));
    query.append("limit", String(params?.limit || 50));
    if (params?.search) query.append("search", params.search);
    if (params?.food_preference) query.append("food_preference", params.food_preference);

    // Support categoryId matching backend curl
    const catId = params?.categoryId || params?.category_id;
    if (catId && isUuid(catId)) {
      query.append("categoryId", catId);
    }
    // Support subcategoryId matching backend curl
    const subCatId = params?.subcategoryId || params?.subcategory_id;
    if (subCatId && isUuid(subCatId)) {
      query.append("subcategoryId", subCatId);
    }
    // Support brandId matching backend curl
    const brId = params?.brandId || params?.brand_id;
    if (brId && isUuid(brId)) {
      query.append("brandId", brId);
    }
    // Support storeId matching backend curl
    const stId = params?.storeId || params?.store_id;
    if (stId && isUuid(stId)) {
      query.append("storeId", stId);
    }
    if (params?.area_id && isUuid(params.area_id)) {
      query.append("area_id", params.area_id);
    }
    if (params?.in_stock_only) query.append("in_stock_only", "true");

    const headers: Record<string, string> = {
      Accept: "application/json",
    };
    if (stId && isUuid(stId)) headers["x-store-id"] = stId;
    if (params?.area_id && isUuid(params.area_id)) headers["x-area-id"] = params.area_id;

    try {
      const rawResult = await apiClient.get<any[]>(
        `/catalog/products?${query.toString()}`,
        {
          headers,
          ...(params?.next ? { next: params.next } : {}),
        }
      );

      let inventoryMap: Map<string, any> | undefined;
      if (stId && isUuid(stId)) {
        try {
          const { inventoryService } = await import("@/lib/api/inventory-service");
          inventoryMap = await inventoryService.getInventoryMap(stId, params?.next);
        } catch {
          // ignore
        }
      }

      if (Array.isArray(rawResult)) {
        return rawResult.map((item) => normalizeProduct(item, inventoryMap));
      }
      return [];
    } catch {
      return [];
    }
  }

  /**
   * Fetch paginated products with metadata from backend API
   * GET /api/v1/catalog/products?page=...&limit=50
   */
  async getProductsPaginated(
    params?: GetCatalogProductsParams
  ): Promise<{
    data: CatalogProduct[];
    meta?: {
      pagination?: {
        page: number;
        limit: number;
        totalItems?: number;
        totalPages?: number;
        hasNextPage?: boolean;
        hasPreviousPage?: boolean;
      };
    };
  }> {
    const page = params?.page || 1;
    const limit = params?.limit || 50;

    const query = new URLSearchParams();
    query.append("page", String(page));
    query.append("limit", String(limit));
    if (params?.search) query.append("search", params.search);
    if (params?.food_preference) query.append("food_preference", params.food_preference);

    const catId = params?.categoryId || params?.category_id;
    if (catId && isUuid(catId)) {
      query.append("categoryId", catId);
    }
    const subCatId = params?.subcategoryId || params?.subcategory_id;
    if (subCatId && isUuid(subCatId)) {
      query.append("subcategoryId", subCatId);
    }
    const brId = params?.brandId || params?.brand_id;
    if (brId && isUuid(brId)) {
      query.append("brandId", brId);
    }
    const stId = params?.storeId || params?.store_id;
    if (stId && isUuid(stId)) {
      query.append("storeId", stId);
    }
    if (params?.area_id && isUuid(params.area_id)) {
      query.append("area_id", params.area_id);
    }
    if (params?.in_stock_only) query.append("in_stock_only", "true");

    const headers: Record<string, string> = {
      Accept: "application/json",
    };
    if (stId && isUuid(stId)) headers["x-store-id"] = stId;
    if (params?.area_id && isUuid(params.area_id)) headers["x-area-id"] = params.area_id;

    try {
      const res = await apiClient.getWithMeta<any[]>(
        `/catalog/products?${query.toString()}`,
        {
          headers,
          ...(params?.next ? { next: params.next } : {}),
        }
      );

      let inventoryMap: Map<string, any> | undefined;
      if (stId && isUuid(stId)) {
        try {
          const { inventoryService } = await import("@/lib/api/inventory-service");
          inventoryMap = await inventoryService.getInventoryMap(stId, params?.next);
        } catch {
          // ignore
        }
      }

      const rawItems = Array.isArray(res.data) ? res.data : [];
      const normalized = rawItems.map((item) => normalizeProduct(item, inventoryMap));

      const hasNext =
        res.meta?.pagination?.hasNextPage !== undefined
          ? Boolean(res.meta.pagination.hasNextPage)
          : rawItems.length >= limit;

      return {
        data: normalized,
        meta: {
          pagination: {
            page,
            limit,
            totalItems: res.meta?.pagination?.totalItems,
            totalPages: res.meta?.pagination?.totalPages,
            hasNextPage: hasNext,
            hasPreviousPage: page > 1,
          },
        },
      };
    } catch {
      return {
        data: [],
        meta: {
          pagination: {
            page,
            limit,
            hasNextPage: false,
            hasPreviousPage: page > 1,
          },
        },
      };
    }
  }

  /**
   * Fetch all active published products across pages (used for sitemaps)
   */
  async getAllActiveProducts(options?: {
    next?: NextFetchRequestConfig;
    maxPages?: number;
  }): Promise<CatalogProduct[]> {
    const maxPages = options?.maxPages ?? 500;
    const all: CatalogProduct[] = [];
    const seen = new Set<string>();

    for (let page = 1; page <= maxPages; page++) {
      const { data, meta } = await this.getProductsPaginated({
        page,
        limit: 100,
        next: options?.next,
      });
      if (!data.length) break;

      let added = 0;
      for (const product of data) {
        if (isPublishableProduct(product) && !seen.has(product.id)) {
          seen.add(product.id);
          all.push(product);
          added++;
        }
      }

      if (!meta?.pagination?.hasNextPage || added === 0) break;
    }

    return all;
  }

  /**
   * Fetch single product by ID or slug directly from backend API
   * GET /api/v1/catalog/products/:id
   */
  async getProductByIdOrSlug(
    idOrSlug: string,
    storeId?: string,
    variantId?: string,
    nextConfig?: NextFetchRequestConfig
  ): Promise<CatalogProduct | null> {
    if (!idOrSlug) return null;

    const effectiveStoreId = isUuid(storeId) ? storeId : undefined;

    let inventoryMap: Map<string, any> | undefined;
    if (effectiveStoreId && isUuid(effectiveStoreId)) {
      try {
        const { inventoryService } = await import("@/lib/api/inventory-service");
        inventoryMap = await inventoryService.getInventoryMap(
          effectiveStoreId,
          nextConfig
        );
      } catch { }
    }

    const queryParams = new URLSearchParams();
    if (variantId) queryParams.set("variantId", variantId);
    const queryString = queryParams.toString() ? `?${queryParams.toString()}` : "";

    const headers: Record<string, string> = {
      Accept: "application/json",
    };
    if (effectiveStoreId && isUuid(effectiveStoreId)) {
      headers["x-store-id"] = effectiveStoreId;
    }

    const reqOpts = nextConfig ? { headers, next: nextConfig } : { headers };

    try {
      // 1. Direct call to GET /catalog/products/:idOrSlug?variantId=... with x-store-id header
      try {
        const raw = await apiClient.get<any>(
          `/catalog/products/${encodeURIComponent(idOrSlug)}${queryString}`,
          reqOpts
        );
        if (raw && (raw.id || raw.name || raw.selected_variant)) {
          const normalized = normalizeProduct(raw, inventoryMap);
          return isPublishableProduct(normalized) ? normalized : null;
        }
      } catch (err: any) {
        if (err?.status === 404) {
          // Allow fallback search below in case backend expects UUID instead of slug
        }
      }

      // 2. Search by slug/query in catalog products API
      const searchRes = await apiClient.get<any[]>(
        `/catalog/products?search=${encodeURIComponent(idOrSlug)}&limit=20`,
        reqOpts
      );
      if (Array.isArray(searchRes) && searchRes.length > 0) {
        const match = searchRes.find((p) => p.slug === idOrSlug || p.id === idOrSlug);
        if (match?.id) {
          try {
            const rawWithVariant = await apiClient.get<any>(
              `/catalog/products/${match.id}${queryString}`,
              reqOpts
            );
            if (rawWithVariant) {
              const normalized = normalizeProduct(rawWithVariant, inventoryMap);
              return isPublishableProduct(normalized) ? normalized : null;
            }
          } catch { }
          const normalized = normalizeProduct(match, inventoryMap);
          return isPublishableProduct(normalized) ? normalized : null;
        }
      }

      // 3. Fallback search across active products
      const all = await this.getProducts({
        limit: 100,
        storeId: effectiveStoreId,
        next: nextConfig,
      });
      const match = all.find((p) => p.slug === idOrSlug || p.id === idOrSlug) || null;
      if (match && match.id) {
        try {
          const rawWithVariant = await apiClient.get<any>(
            `/catalog/products/${match.id}${queryString}`,
            reqOpts
          );
          if (rawWithVariant) {
            const normalized = normalizeProduct(rawWithVariant, inventoryMap);
            return isPublishableProduct(normalized) ? normalized : null;
          }
        } catch { }
        return isPublishableProduct(match) ? match : null;
      }
      return null;
    } catch {
      return null;
    }
  }

  /**
   * Fetch public variant details by variant ID
   * GET /api/v1/catalog/variants/:variantId
   */
  async getVariantById(
    variantId: string,
    nextConfig?: NextFetchRequestConfig
  ): Promise<PublicVariantDetail | null> {
    if (!variantId || !isUuid(variantId)) return null;

    try {
      const res = await apiClient.get<PublicVariantDetail | { data: PublicVariantDetail } | null>(
        API_ENDPOINTS.CATALOG.VARIANT_DETAIL(encodeURIComponent(variantId)),
        nextConfig ? { fallbackData: null, next: nextConfig } : null
      );

      const raw: any =
        res && typeof res === "object" && "data" in res && (res as any).data
          ? (res as any).data
          : res;

      if (!raw || !raw.id) return null;

      const sortedImages = Array.isArray(raw.images)
        ? [...raw.images].sort(
          (a, b) =>
            (b?.is_primary ? 1 : 0) - (a?.is_primary ? 1 : 0) ||
            (Number(a?.display_order ?? 0) - Number(b?.display_order ?? 0))
        )
        : [];

      return {
        ...raw,
        attributes: Array.isArray(raw.attributes) ? raw.attributes : [],
        images: sortedImages,
      } as PublicVariantDetail;
    } catch {
      return null;
    }
  }
}

export const catalogService = new CatalogService();
