import { CartItem } from "./cart";
import { DeliveryLocation } from "./location";
import { OrderAddressPayload } from "./payment";

export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PROCESSING"
  | "PREPARING"
  | "PACKED"
  | "PARTNER_ASSIGNED"
  | "ASSIGNED"
  | "PICKED_UP"
  | "SHIPPED"
  | "OUT_FOR_DELIVERY"
  | "ON_THE_WAY"
  | "IN_TRANSIT"
  | "REACHED_GATE"
  | "DELIVERED"
  | "CANCELLED"
  | "RETURNED"
  | "placed"
  | "confirmed"
  | "packing"
  | "out_for_delivery"
  | "delivered"
  | "cancelled";

export type PaymentStatus =
  | "PENDING"
  | "PAID"
  | "FAILED"
  | "REFUNDED"
  | "INITIATED"
  | "COMPLETED"
  | "pending"
  | "paid"
  | "failed";

export interface TrackingCoordinates {
  latitude: number;
  longitude: number;
  updatedAt?: string;
  timestamp?: string;
}

export interface TrackingDeliveryPartner {
  id?: string;
  name: string;
  phone?: string;
  maskedPhone?: string;
  photo?: string;
  photoUrl?: string;
  avatarUrl?: string;
  vehicleType?: string;
  vehicleNumber?: string;
  vehicleDetails?: string;
  rating?: number;
  location?: TrackingCoordinates | null;
}

export interface OrderTrackingEvent {
  id?: string;
  status?: string;
  event_type?: string;
  eventType?: string;
  title?: string;
  notes?: string;
  description?: string;
  created_at?: string;
  createdAt?: string;
  timestamp?: string;
}

export interface OrderTrackingSummary {
  orderId: string;
  orderNumber?: string;
  status: OrderStatus | string;
  paymentStatus?: PaymentStatus | string;
  paymentMethod?: string;
  estimatedDeliveryAt?: string | null;
  orderTiming?: {
    estimatedMinutesRemaining?: number;
    placedAt?: string;
    deliveredAt?: string;
  };
  assignedPartner?: TrackingDeliveryPartner | null;
  partnerLocation?: TrackingCoordinates | null;
  storeLocation?: {
    name?: string;
    address?: string;
    latitude?: number;
    longitude?: number;
  } | null;
  customerLocation?: {
    address?: string;
    latitude?: number;
    longitude?: number;
  } | null;
  routePolyline?: Array<[number, number]> | null;
  lastLocationUpdatedAt?: string | null;
  distanceRemainingKm?: number | null;
  isCancellable?: boolean;
  supportedStatuses?: string[];
  events?: OrderTrackingEvent[];
  raw?: unknown;
}

export interface BackendOrderItem {
  id?: string;
  productId?: string;
  product_id?: string;
  variantId?: string;
  variant_id?: string;
  productName?: string;
  product_name?: string;
  name?: string;
  variantSku?: string;
  variant_sku?: string;
  quantity: number;
  qty?: number;
  unitPrice?: number | string;
  unit_price?: number | string;
  price?: number;
  totalPrice?: number | string;
  total_price?: number | string;
  taxAmount?: number | string;
  tax_amount?: number | string;
  discountAmount?: number | string;
  discount_amount?: number | string;
  imageUrl?: string;
  image_url?: string;
  image?: string;
  thumbnail_url?: string | null;
  unit?: string;
}

export interface BackendOrder {
  id: string;
  orderNumber?: string;
  order_number?: string;
  storeId?: string;
  store_id?: string;
  customerId?: string;
  customer_id?: string;
  status: OrderStatus;
  paymentStatus?: PaymentStatus;
  payment_status?: PaymentStatus;
  paymentMethod?: string;
  payment_method?: string;
  currency?: string;
  subtotal: number | string;
  discountTotal?: number | string;
  discount_total?: number | string;
  couponCode?: string | null;
  coupon_code?: string | null;
  couponDiscount?: number | string;
  coupon_discount?: number | string;
  shippingTotal?: number | string;
  shipping_total?: number | string;
  handlingFee?: number | string;
  handling_fee?: number | string;
  taxTotal?: number | string;
  tax_total?: number | string;
  grandTotal?: number | string;
  grand_total?: number | string;
  totalAmount?: number | string;
  total_amount?: number | string;
  deliveryMethod?: string;
  delivery_method?: string;
  deliveryInstructions?: string | null;
  delivery_instructions?: string | null;
  estimatedDeliveryAt?: string | null;
  estimated_delivery_at?: string | null;
  trackingNumber?: string;
  tracking_number?: string;
  notes?: string | null;
  shippingAddress?: OrderAddressPayload | any;
  shipping_address?: OrderAddressPayload | any;
  billingAddress?: OrderAddressPayload | any;
  billing_address?: OrderAddressPayload | any;
  store?: {
    id?: string;
    name?: string;
    address?: string;
    latitude?: number | string | null;
    longitude?: number | string | null;
  } | null;
  deliveryPartner?: TrackingDeliveryPartner | null;
  assignedPartner?: TrackingDeliveryPartner | null;
  supportedStatuses?: string[];
  events?: OrderTrackingEvent[];
  isCancellable?: boolean;
  is_cancellable?: boolean;
  items: BackendOrderItem[];
  createdAt?: string;
  created_at?: string;
  updatedAt?: string;
  updated_at?: string;
  deliveredAt?: string;
  delivered_at?: string;
  pdf_url?: string | null;
  pdfUrl?: string | null;
  invoice_url?: string | null;
  invoiceUrl?: string | null;
  invoice_number?: string | null;
  invoiceNumber?: string | null;
  amount?: string | number;
  date?: string;
  time?: string;
  placed_at?: string;
  items_count?: number;
  image_url?: string;
  image?: string;
}

export interface OrderTrackingStep {
  status: OrderStatus;
  title: string;
  description: string;
  timestamp?: string;
  isCompleted: boolean;
  isCurrent: boolean;
}

export interface Order {
  id: string;
  orderNumber: string;
  items: CartItem[];
  itemCount: number;
  totalAmount: number;
  savingsAmount: number;
  status: OrderStatus;
  paymentMethod: "cod" | "upi" | "card" | string;
  paymentStatus: "pending" | "paid" | "failed" | string;
  createdAt: string;
  deliveredAt?: string;
  deliveryLocation?: DeliveryLocation;
  deliveryPartner?: {
    name: string;
    phone: string;
    photo?: string;
    vehicleNumber?: string;
  };
  trackingSteps?: OrderTrackingStep[];
}

