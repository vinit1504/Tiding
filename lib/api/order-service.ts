import { apiClient } from "./api-client";
import { API_ENDPOINTS } from "@/lib/constants/api-endpoints";
import { CreateOrderPayload, CreateOrderResponse } from "@/types/payment";
import {
  BackendOrder,
  OrderTrackingEvent,
  OrderTrackingSummary,
} from "@/types/order";
import { normalizeTrackingSummary } from "@/lib/utils/order-helpers";

export interface GetOrdersParams {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  status?: string;
}

export class OrderService {
  private inFlightOrdersRequests = new Map<string, Promise<BackendOrder[]>>();

  /**
   * POST /api/v1/orders
   * Create an order from active cart items
   */
  async createOrder(
    payload: CreateOrderPayload,
    fallbackData?: CreateOrderResponse
  ): Promise<CreateOrderResponse> {
    const res = await apiClient.post<
      { data: CreateOrderResponse; success: boolean } | CreateOrderResponse,
      CreateOrderPayload
    >(
      API_ENDPOINTS.ORDERS.CREATE,
      payload,
      fallbackData ? { fallbackData } : undefined
    );
    if (res && "data" in res && (res as any).data) {
      return (res as any).data;
    }
    return res as CreateOrderResponse;
  }

  /**
   * GET /api/v1/orders
   * Fetch active orders with pagination and sorting (with concurrency deduplication)
   */
  async getMyOrders(params?: GetOrdersParams): Promise<BackendOrder[]> {
    const searchParams = new URLSearchParams();
    searchParams.set("page", String(params?.page || 1));
    searchParams.set("limit", String(params?.limit || 20));
    searchParams.set("sortBy", params?.sortBy || "created_at");
    searchParams.set("sortOrder", params?.sortOrder || "desc");
    if (params?.status) {
      searchParams.set("status", params.status);
    }

    const endpoint = `${API_ENDPOINTS.ORDERS.LIST}?${searchParams.toString()}`;

    // Return active in-flight request if already in progress for this endpoint
    if (this.inFlightOrdersRequests.has(endpoint)) {
      return this.inFlightOrdersRequests.get(endpoint)!;
    }

    const requestPromise = (async () => {
      try {
        const res = await apiClient.get<any>(endpoint, []);

        // Support both wrapped array { data: [...] } and raw array [...]
        if (Array.isArray(res)) {
          return res as BackendOrder[];
        }
        if (res && Array.isArray(res.data)) {
          return res.data as BackendOrder[];
        }
        return [];
      } finally {
        this.inFlightOrdersRequests.delete(endpoint);
      }
    })();

    this.inFlightOrdersRequests.set(endpoint, requestPromise);
    return requestPromise;
  }

  /**
   * GET /api/v1/orders/:orderId
   * Fetch specific order details
   */
  async getOrder(orderId: string): Promise<BackendOrder | null> {
    const res = await apiClient.get<any>(API_ENDPOINTS.ORDERS.DETAIL(orderId));
    if (res && "data" in res && (res as any).data) {
      return (res as any).data;
    }
    return res as BackendOrder;
  }

  /**
   * POST /api/v1/orders/:orderId/cancel
   * Cancel an order in PENDING or CONFIRMED state
   */
  async cancelOrder(orderId: string, reason: string = "Customer requested cancellation."): Promise<{ success: boolean; message?: string }> {
    return apiClient.post<{ success: boolean; message?: string }, { reason: string }>(
      API_ENDPOINTS.ORDERS.CANCEL(orderId),
      { reason }
    );
  }

  /**
   * GET /api/v1/tracking/orders/:orderId/events
   * Returns chronological timeline of order fulfillment milestones
   */
  async getOrderTrackingEvents(orderId: string): Promise<OrderTrackingEvent[]> {
    const res = await apiClient.get<any>(`/tracking/orders/${orderId}/events`, []);
    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res.data)) return res.data;
    return [];
  }

  /**
   * GET /api/v1/tracking/orders/:orderId
   * Returns live tracking summary including assigned delivery partner, coordinates, and ETA
   */
  async getOrderTrackingSummary(orderId: string): Promise<OrderTrackingSummary | null> {
    try {
      const res = await apiClient.get<any>(`/tracking/orders/${orderId}`);
      return normalizeTrackingSummary(res, orderId);
    } catch {
      return null;
    }
  }

  /**
   * PATCH /api/v1/orders/:orderId/status
   * Updates order status milestone (ADMIN / STORE STAFF)
   */
  async updateOrderStatus(
    orderId: string,
    status: "CONFIRMED" | "PROCESSING" | "OUT_FOR_DELIVERY" | "DELIVERED" | "CANCELLED",
    notes?: string
  ): Promise<any> {
    return apiClient.patch(`/orders/${orderId}/status`, { status, notes });
  }
}

export const orderService = new OrderService();

