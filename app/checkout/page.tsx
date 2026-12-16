"use client";

import React, { useState, useEffect, useRef, useMemo, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useIsFetching } from "@tanstack/react-query";
import { useSetAtom } from "jotai";
import { QUERY_KEYS } from "@/queries/query-keys";
import { toast } from "sonner";
import {
  ShoppingBag,
  ArrowLeft,
  MapPin,
  Edit3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/hooks/use-cart";
import { useAuth } from "@/hooks/use-auth";
import { useStoreContext } from "@/hooks/use-store-context";
import { useStoreDetailsQuery } from "@/queries/store/use-store-queries";
import { useOrderDetailQuery } from "@/queries/order/use-order-queries";
import {
  isLocationModalOpenAtom,
  persistentActiveOrderAtom,
} from "@/stores";
import { loadRazorpayScript } from "@/lib/utils/razorpay";
import { checkoutService } from "@/lib/api/checkout-service";
import { orderService } from "@/lib/api/order-service";
import {
  cartService,
  isLocalItemInBackendSummary,
} from "@/lib/api/cart-service";
import { couponService } from "@/lib/api/coupon-service";
import { isUuid } from "@/lib/api/catalog-service";
import {
  useInitiateCheckoutMutation,
  useCheckoutPaymentIntentMutation,
  useCheckoutVerifyPaymentMutation,
  useCompleteCheckoutMutation,
  useCancelCheckoutMutation,
} from "@/queries/checkout/use-checkout-mutations";
import { RazorpayOptions, RazorpayHandlerResponse } from "@/types/payment";
import { CheckoutWithItems } from "@/types/checkout";
import { isValidPhone } from "@/lib/validators";
import {
  extractOrderAddress,
  extractOrderFinancials,
  parseValidCoordinates,
} from "@/lib/utils/order-helpers";

import { CheckoutPageHeader } from "@/components/checkout/checkout-page-header";
import { CheckoutStepper } from "@/components/checkout/checkout-stepper";
import { CheckoutItems } from "@/components/checkout/CheckoutItems";
import { CheckoutAddress } from "@/components/checkout/CheckoutAddress";
import {
  PriceSummary,
  MobileStickyCheckoutBar,
} from "@/components/checkout/PriceSummary";
import { CheckoutPaymentOption } from "@/components/checkout/PaymentMethods";
import {
  PaymentForm,
  PaymentFlowState,
  getPaymentOptionLabel,
} from "@/components/payment/PaymentForm";
import { PaymentStage } from "@/components/payment/PaymentProcessing";
import { AddressCardData } from "@/components/checkout/delivery-address-section";
import { OrderSummaryReview } from "@/components/checkout/order-summary-review";
import {
  OrderSuccessView,
  PlacedOrderDetails,
} from "@/components/checkout/order-success-view";
import { CheckoutSkeleton } from "@/components/checkout/checkout-skeleton";
import { formatCurrency } from "@/lib/utils";

export default function CheckoutPage() {
  return (
    <Suspense fallback={<CheckoutSkeleton />}>
      <CheckoutPageContent />
    </Suspense>
  );
}

function CheckoutPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderIdFromUrl = searchParams.get("orderId");

  const {
    items: cartItems,
    cartCount,
    bill,
    clearCart,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
    updateQuantity,
    removeItem,
    isSyncing,
    serverSummary,
    refetchServerCart,
  } = useCart();

  const isFetchingCart = useIsFetching({ queryKey: QUERY_KEYS.CART.ALL }) > 0;
  const setIsLocationModalOpen = useSetAtom(isLocationModalOpenAtom);
  const setActiveOrder = useSetAtom(persistentActiveOrderAtom);

  const {
    selectedLocation: location,
    selectedStoreId,
    activeStoreId,
    locationSelected,
    isServiceable,
    storeResolutionLoading,
    canCheckout,
  } = useStoreContext();

  const { data: storeDetails } = useStoreDetailsQuery(
    selectedStoreId || activeStoreId
  );
  const { user, isAuthenticated, openLogin } = useAuth();

  // If URL has ?orderId=..., fetch real backend order for confirmation reload safety
  const { data: urlOrder, isLoading: isUrlOrderLoading } = useOrderDetailQuery(
    orderIdFromUrl || ""
  );

  // Stepper state: 1: Items, 2: Delivery Address & Contact, 3: Payment
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);
  const [isMounted, setIsMounted] = useState(false);

  // Delivery & contact state
  const [selectedAddress, setSelectedAddress] = useState<AddressCardData | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [contactError, setContactError] = useState<string | null>(null);
  const [selectedInstruction, setSelectedInstruction] = useState<string>("Leave at door");
  const [customNotes, setCustomNotes] = useState<string>("");

  // Payment & checkout session state
  const [paymentMethod, setPaymentMethod] = useState<CheckoutPaymentOption>("upi");
  const [checkoutSession, setCheckoutSession] = useState<CheckoutWithItems | null>(null);
  const [paymentFlowState, setPaymentFlowState] = useState<PaymentFlowState>("idle");
  const [paymentStage, setPaymentStage] = useState<PaymentStage>("initiating");
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<PlacedOrderDetails | null>(null);

  // Prevent concurrent or duplicate payment submissions
  const isSubmittingRef = useRef(false);
  const idempotencyKeyRef = useRef<string | null>(null);
  const hasGatewayOutcomeRef = useRef(false);
  const pendingPaymentRef = useRef<{
    checkoutId: string;
    paymentId: string;
    paymentOrderId: string;
    signature: string;
    session: CheckoutWithItems;
    paymentLabel: string;
  } | null>(null);
  const [hasPendingVerification, setHasPendingVerification] = useState(false);

  const initiateCheckoutMutation = useInitiateCheckoutMutation();
  const checkoutPaymentIntentMutation = useCheckoutPaymentIntentMutation();
  const checkoutVerifyPaymentMutation = useCheckoutVerifyPaymentMutation();
  const completeCheckoutMutation = useCompleteCheckoutMutation();
  const cancelCheckoutMutation = useCancelCheckoutMutation();

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (
      isMounted &&
      !isAuthenticated &&
      !placedOrder &&
      !orderIdFromUrl &&
      cartCount > 0
    ) {
      toast.info("Please log in to continue with checkout");
      openLogin("/checkout");
    }
  }, [isMounted, isAuthenticated, placedOrder, orderIdFromUrl, cartCount, openLogin]);

  // Determine whether Cash on Delivery is enabled by backend/store/config
  const isCodEnabled = useMemo(() => {
    if (process.env.NEXT_PUBLIC_ENABLE_COD === "false") return false;
    if (checkoutSession?.cod_enabled === false) return false;
    if (checkoutSession?.is_cod_enabled === false) return false;
    if (
      Array.isArray(checkoutSession?.allowed_payment_methods) &&
      checkoutSession.allowed_payment_methods.length > 0
    ) {
      return checkoutSession.allowed_payment_methods
        .map((m) => m.toUpperCase())
        .includes("COD");
    }
    if (storeDetails?.settings?.is_cod_enabled === false) return false;
    if (storeDetails?.settings?.cod_enabled === false) return false;
    return true;
  }, [checkoutSession, storeDetails]);

  useEffect(() => {
    if (!isCodEnabled && paymentMethod === "cod") {
      setPaymentMethod("upi");
    }
  }, [isCodEnabled, paymentMethod]);

  // Build confirmation view details if loaded via ?orderId=
  const urlPlacedOrder: PlacedOrderDetails | null = useMemo(() => {
    if (!urlOrder) return null;
    const financials = extractOrderFinancials(urlOrder);
    const addr = extractOrderAddress(urlOrder);
    const createdIso = urlOrder.createdAt || urlOrder.created_at || urlOrder.placed_at;
    return {
      orderId: urlOrder.id,
      orderNumber: urlOrder.orderNumber || urlOrder.order_number || urlOrder.id,
      paymentMethod: urlOrder.paymentMethod || urlOrder.payment_method || "Online Payment",
      paymentStatus: urlOrder.paymentStatus || urlOrder.payment_status,
      totalAmount: financials.grandTotal,
      items: (urlOrder.items || []).map((it, idx) => ({
        id: it.variantId || it.variant_id || it.productId || it.product_id || `item-${idx}`,
        productId: it.productId || it.product_id || "",
        variantId: it.variantId || it.variant_id,
        name: it.productName || it.product_name || it.name || "Item",
        slug: "",
        image_url:
          it.imageUrl || it.image_url || it.thumbnail_url || it.image || "",
        unit: it.unit || "",
        price: Number(it.unitPrice ?? it.unit_price ?? it.price ?? 0),
        mrp: Number(it.unitPrice ?? it.unit_price ?? it.price ?? 0),
        quantity: Number(it.quantity ?? it.qty ?? 1),
        maxStock: 99,
      })),
      placedAt: createdIso
        ? new Date(createdIso).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })
        : "Confirmed",
      placedAtIso: createdIso,
      etaMinutes: location.deliveryEtaMinutes || 15,
      estimatedDeliveryAt:
        urlOrder.estimatedDeliveryAt || urlOrder.estimated_delivery_at || null,
      address: addr.fullAddress,
      recipientName: addr.recipientName,
      phone: addr.recipientPhone,
      instruction:
        urlOrder.deliveryInstructions ||
        urlOrder.delivery_instructions ||
        urlOrder.notes ||
        undefined,
      status: urlOrder.status,
      storeName: urlOrder.store?.name || location.darkStoreName,
      bill: {
        itemTotal: financials.subtotal,
        subtotal: financials.subtotal,
        couponDiscount: financials.couponDiscount || financials.discountTotal,
        deliveryFee: financials.shippingTotal,
        handlingFee: financials.handlingFee,
        taxTotal: financials.taxTotal,
        grandTotal: financials.grandTotal,
      },
    };
  }, [urlOrder, location.darkStoreName, location.deliveryEtaMinutes]);

  if (
    !isMounted ||
    storeResolutionLoading ||
    (orderIdFromUrl && isUrlOrderLoading && !placedOrder) ||
    (cartCount === 0 &&
      paymentFlowState === "idle" &&
      !placedOrder &&
      !urlPlacedOrder &&
      (isSyncing || isFetchingCart))
  ) {
    return <CheckoutSkeleton />;
  }

  // Order Confirmation screen after backend-verified placement
  const confirmedOrder = placedOrder || urlPlacedOrder;
  if (confirmedOrder) {
    return (
      <OrderSuccessView
        order={confirmedOrder}
        onStartNewOrder={() => setPlacedOrder(null)}
      />
    );
  }

  // Require confirmed serviceable location before checkout
  if (!canCheckout || !selectedStoreId) {
    return (
      <div className="container mx-auto max-w-md px-4 py-16 sm:py-24 text-center space-y-4">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600">
          <MapPin className="h-8 w-8 stroke-[1.5]" />
        </div>
        <h2 className="text-xl font-black text-[var(--text-primary)]">
          {!locationSelected
            ? "Select your delivery location"
            : !isServiceable
            ? "Delivery unavailable here"
            : "Confirm delivery availability"}
        </h2>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
          {!locationSelected
            ? "Please select a serviceable delivery location to proceed with checkout."
            : "Sorry, delivery is not available at this location. Please choose another address."}
        </p>
        <div className="flex items-center justify-center gap-2 pt-2">
          <Button
            onClick={() => setIsLocationModalOpen(true)}
            className="h-10 px-5 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white font-bold text-xs rounded-xl cursor-pointer shadow-xs"
          >
            {locationSelected ? "Change Location" : "Select Location"}
          </Button>
          <Link href="/cart">
            <Button
              variant="outline"
              className="h-10 px-5 font-bold text-xs rounded-xl gap-2 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Cart</span>
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  if (cartCount === 0 && paymentFlowState === "idle") {
    return (
      <div className="container mx-auto max-w-md px-4 py-16 sm:py-24 text-center space-y-4">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--surface-secondary)] text-[var(--text-muted)]">
          <ShoppingBag className="h-8 w-8 stroke-[1.5]" />
        </div>
        <h2 className="text-xl font-black text-[var(--text-primary)]">
          Your checkout is empty
        </h2>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
          Add fresh groceries to your cart before proceeding to checkout.
        </p>
        <div className="pt-2">
          <Link href="/">
            <Button className="h-10 px-5 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white font-bold text-xs rounded-xl gap-2 cursor-pointer shadow-xs">
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Store</span>
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const effectiveGrandTotal =
    checkoutSession?.grand_total !== undefined
      ? Number(checkoutSession.grand_total)
      : bill.grandTotal;

  const scrollToTop = () => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const validateDeliveryStep = (): boolean => {
    if (!selectedAddress) {
      toast.error("Please select or add a delivery address to continue");
      return false;
    }
    if (!customerName.trim() || customerName.trim().length < 2) {
      setContactError("Please enter the recipient's full name");
      toast.error("Please enter customer name");
      return false;
    }
    if (!isValidPhone(customerPhone)) {
      setContactError("Please enter a valid 10-digit mobile number");
      toast.error("Please enter a valid mobile number");
      return false;
    }
    setContactError(null);
    return true;
  };

  // Sync checkout session with backend (ensure server cart is populated -> initiate -> attach address)
  const syncBackendCheckoutSession = async (): Promise<CheckoutWithItems> => {
    const serverItems = serverSummary?.active_items || [];
    const hasUnsyncedItems =
      cartItems.some((it) => !it.cartItemId) ||
      serverItems.length === 0 ||
      cartItems.some((it) => !isLocalItemInBackendSummary(it, serverItems));

    if (hasUnsyncedItems) {
      let syncedSummary = await cartService.mergeGuestCart(undefined, cartItems);
      if (!syncedSummary?.active_items?.length) {
        syncedSummary = await cartService.getMyCart();
      }
      await refetchServerCart();

      if (!syncedSummary?.active_items?.length) {
        throw new Error(
          "Your cart could not be synced with the server. Please return to your cart and re-add your items before paying."
        );
      }
    }

    const notesCombined = `${selectedInstruction}${
      customNotes.trim() ? ` - ${customNotes.trim()}` : ""
    }`;

    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = `chk_${Date.now()}_${Math.random()
        .toString(36)
        .slice(2, 10)}`;
    }

    let session = await initiateCheckoutMutation.mutateAsync({
      storeId: selectedStoreId,
      couponCode: appliedCoupon?.code || undefined,
      notes: notesCombined,
      idempotencyKey: idempotencyKeyRef.current,
    });

    if (!session?.id) {
      throw new Error("Unable to initialize checkout session on server.");
    }

    if (selectedAddress?.id && isUuid(selectedAddress.id)) {
      try {
        session = await checkoutService.selectAddress(session.id, {
          shippingAddressId: selectedAddress.id,
          sameAsShipping: true,
        });
      } catch (err) {
        console.warn("Select address sync notice:", err);
      }
    }

    try {
      session = await checkoutService.selectDeliveryOption(session.id, {
        deliveryMethod: "EXPRESS",
      });
    } catch {
      // Optional if backend already defaults delivery option
    }

    setCheckoutSession(session);
    return session;
  };

  const handleProceedToDelivery = () => {
    if (cartCount === 0) {
      toast.error("Your cart is empty");
      return;
    }
    setCurrentStep(2);
    scrollToTop();
  };

  const handleProceedToPayment = async () => {
    if (!validateDeliveryStep()) return;
    setCurrentStep(3);
    scrollToTop();

    // Pre-sync checkout session so server taxes/totals/COD availability are accurate
    if (isAuthenticated) {
      try {
        await syncBackendCheckoutSession();
      } catch {
        // Will retry cleanly on payment submission
      }
    }
  };

  const handleStepClick = (step: 1 | 2 | 3) => {
    if (paymentFlowState === "processing") return;
    if (step === 1) {
      setCurrentStep(1);
    } else if (step === 2) {
      setCurrentStep(2);
    } else if (step === 3) {
      handleProceedToPayment();
    }
  };

  const buildPlacedOrderFromBackend = (
    finalizedOrder: any,
    fallbackId: string,
    chosenPaymentLabel: string,
    resolvedSession: CheckoutWithItems
  ): PlacedOrderDetails => {
    const orderId = finalizedOrder?.id || fallbackId;
    const orderNumber =
      finalizedOrder?.order_number ||
      finalizedOrder?.orderNumber ||
      orderId;
    const financials = finalizedOrder
      ? extractOrderFinancials(finalizedOrder)
      : {
          subtotal: Number(resolvedSession.subtotal ?? bill.itemTotal),
          discountTotal: Number(resolvedSession.discount_total ?? bill.couponDiscount),
          couponDiscount: Number(resolvedSession.discount_total ?? bill.couponDiscount),
          shippingTotal: Number(resolvedSession.shipping_total ?? bill.deliveryFee),
          handlingFee: Number(resolvedSession.handling_fee ?? bill.handlingFee),
          taxTotal: Number(resolvedSession.tax_total ?? bill.taxTotal ?? 0),
          grandTotal: Number(resolvedSession.grand_total ?? bill.grandTotal),
        };

    // Only pass real backend/user coordinates (never fabricate coordinates)
    const userCoords = parseValidCoordinates(
      selectedAddress?.latitude ?? location?.coordinates?.latitude,
      selectedAddress?.longitude ?? location?.coordinates?.longitude
    );
    const storeCoords = parseValidCoordinates(
      storeDetails?.latitude,
      storeDetails?.longitude
    );

    const placedIso =
      finalizedOrder?.placed_at ||
      finalizedOrder?.created_at ||
      finalizedOrder?.createdAt ||
      new Date().toISOString();

    return {
      orderId,
      orderNumber,
      paymentMethod: chosenPaymentLabel,
      paymentStatus:
        finalizedOrder?.payment_status ||
        finalizedOrder?.paymentStatus ||
        (paymentMethod === "cod" ? "PENDING" : "PAID"),
      totalAmount: financials.grandTotal || bill.grandTotal,
      items: [...cartItems],
      placedAt: new Date(placedIso).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      placedAtIso: placedIso,
      etaMinutes: location.deliveryEtaMinutes || 15,
      estimatedDeliveryAt:
        finalizedOrder?.estimated_delivery_at ||
        finalizedOrder?.estimatedDeliveryAt ||
        resolvedSession.estimated_delivery_at ||
        null,
      address: selectedAddress
        ? [
            selectedAddress.addressLine1,
            selectedAddress.addressLine2,
            selectedAddress.city,
            selectedAddress.state,
            selectedAddress.pincode,
          ]
            .filter(Boolean)
            .join(", ")
        : location.formattedAddress,
      recipientName: customerName.trim() || selectedAddress?.recipientName,
      phone: customerPhone.trim() || selectedAddress?.phone,
      instruction: selectedInstruction
        ? `${selectedInstruction}${customNotes ? ` (${customNotes})` : ""}`
        : customNotes || undefined,
      slot: "Express Delivery",
      status: finalizedOrder?.status || "CONFIRMED",
      bill: {
        itemTotal: bill.itemTotal,
        mrpTotal: bill.mrpTotal,
        subtotal: financials.subtotal,
        couponDiscount: financials.couponDiscount,
        deliveryFee: financials.shippingTotal,
        handlingFee: financials.handlingFee,
        taxTotal: financials.taxTotal,
        grandTotal: financials.grandTotal,
      },
      userCoordinates: userCoords || undefined,
      storeCoordinates: storeCoords || undefined,
      storeName: storeDetails?.name || location.darkStoreName || "Tiding Store",
    };
  };

  const lockCouponUsage = async (orderId: string) => {
    if (!appliedCoupon?.couponId) return;
    try {
      await couponService.applyCoupon({
        couponId: appliedCoupon.couponId,
        orderId,
        cartTotal: bill.itemTotal,
        items: cartItems.map((it) => ({
          productId: it.productId,
          quantity: it.quantity,
          unitPrice: Number(it.price || 0),
        })),
      });
    } catch (couponErr) {
      console.warn("Coupon apply notice:", couponErr);
    }
  };

  const applyConfirmedOrderSuccess = async (
    finalizedOrder: any,
    resolvedSession: CheckoutWithItems,
    paymentLabel: string,
    toastMessage: string = "Payment verified! Your order is confirmed."
  ) => {
    await lockCouponUsage(finalizedOrder.id);

    const orderDetails = buildPlacedOrderFromBackend(
      finalizedOrder,
      finalizedOrder.id,
      paymentLabel,
      resolvedSession
    );

    pendingPaymentRef.current = null;
    setHasPendingVerification(false);
    clearCart();
    setActiveOrder(orderDetails);
    setPlacedOrder(orderDetails);
    setPaymentFlowState("success");
    idempotencyKeyRef.current = null;
    isSubmittingRef.current = false;
    scrollToTop();
    router.replace(`/checkout?orderId=${finalizedOrder.id}`);
    toast.success(toastMessage);
  };

  const recoverCompletedOrder = async (
    checkoutId: string,
    resolvedSession: CheckoutWithItems,
    paymentLabel: string
  ): Promise<boolean> => {
    try {
      const serverCheckout: any = await checkoutService
        .getCheckoutById(checkoutId)
        .catch(() => null);
      const recoveredFromCheckout =
        serverCheckout?.order ||
        (serverCheckout?.status === "COMPLETED" && serverCheckout?.order_id
          ? {
              id: serverCheckout.order_id,
              order_number: serverCheckout.order_number,
              status: "CONFIRMED",
              payment_status: serverCheckout.payment_status || "PAID",
            }
          : null);

      const finalizedOrder =
        recoveredFromCheckout ||
        (await orderService.getOrder(checkoutId).catch(() => null));

      if (finalizedOrder?.id) {
        await applyConfirmedOrderSuccess(
          finalizedOrder,
          serverCheckout || resolvedSession,
          paymentLabel,
          "Payment verified! Your order is confirmed."
        );
        return true;
      }
    } catch {
      // Recovery check is best-effort
    }
    return false;
  };

  const finalizeAuthorizedPayment = async (pending: {
    checkoutId: string;
    paymentId: string;
    paymentOrderId: string;
    signature: string;
    session: CheckoutWithItems;
    paymentLabel: string;
  }) => {
    const { checkoutId, paymentId, paymentOrderId, signature, session, paymentLabel } = pending;
    isSubmittingRef.current = true;
    setPaymentError(null);
    setPaymentFlowState("processing");
    setPaymentStage("verifying");
    scrollToTop();

    try {
      const verifyRes: any = await checkoutVerifyPaymentMutation.mutateAsync({
        checkoutId,
        dto: {
          paymentId,
          paymentOrderId,
          signature,
          gatewayOrderId: paymentOrderId,
          gatewayPaymentId: paymentId,
          gatewaySignature: signature,
        },
      });

      if (verifyRes && verifyRes.success === false) {
        throw new Error(verifyRes.message || "Payment signature verification failed.");
      }

      const verifyData = verifyRes?.data !== undefined ? verifyRes.data : verifyRes;
      let finalizedOrder =
        verifyData?.order ||
        (verifyData?.order_id
          ? {
              id: verifyData.order_id,
              order_number: verifyData.order_number,
              status: "CONFIRMED",
              payment_status: "PAID",
            }
          : null);

      if (!finalizedOrder?.id) {
        setPaymentStage("completing");
        const completeResult: any = await completeCheckoutMutation.mutateAsync({
          checkoutId,
          dto: {
            paymentMethod: "RAZORPAY",
            paymentId,
            idempotencyKey: idempotencyKeyRef.current || undefined,
          },
        });
        finalizedOrder =
          completeResult?.order || completeResult?.data?.order || completeResult;
      } else {
        setPaymentStage("completing");
      }

      if (!finalizedOrder?.id) {
        const recovered = await recoverCompletedOrder(checkoutId, session, paymentLabel);
        if (recovered) return;
        throw new Error(
          "Payment was received, but order finalization did not return an order ID. Please click Verify & Confirm Order."
        );
      }

      await applyConfirmedOrderSuccess(finalizedOrder, session, paymentLabel);
    } catch (verifyErr: any) {
      // Before marking failed, check whether the backend already finalized the order (e.g. client timeout)
      const recovered = await recoverCompletedOrder(checkoutId, session, paymentLabel);
      if (recovered) return;

      isSubmittingRef.current = false;
      pendingPaymentRef.current = pending;
      setHasPendingVerification(true);
      const msg =
        verifyErr?.message ||
        "Payment was received, but server confirmation timed out. Click Verify & Confirm Order to complete your order.";
      setPaymentError(msg);
      setPaymentFlowState("failed");
      scrollToTop();
      toast.error(msg);
    }
  };

  const handlePlaceOrder = async () => {
    // Guard against multiple simultaneous submissions
    if (isSubmittingRef.current || paymentFlowState === "processing") {
      return;
    }

    if (!canCheckout || !selectedStoreId) {
      toast.error("Please confirm a serviceable delivery location first.");
      setIsLocationModalOpen(true);
      return;
    }

    if (!isAuthenticated) {
      toast.error("Please log in to complete your order");
      openLogin("/checkout");
      return;
    }

    if (!validateDeliveryStep()) {
      setCurrentStep(2);
      return;
    }

    if (paymentMethod === "cod" && !isCodEnabled) {
      toast.error("Cash on Delivery is currently unavailable for this order.");
      return;
    }

    isSubmittingRef.current = true;
    hasGatewayOutcomeRef.current = false;
    pendingPaymentRef.current = null;
    setHasPendingVerification(false);
    setPaymentError(null);
    setPaymentStage("initiating");
    setPaymentFlowState("processing");
    scrollToTop();

    try {
      const session: any = await syncBackendCheckoutSession();
      const checkoutId = session.id;
      const paymentLabel = getPaymentOptionLabel(paymentMethod);

      // If this checkout session already completed on the server (idempotent replay), confirm directly
      if (session?.status === "COMPLETED") {
        const existingOrder =
          session?.order ||
          (session?.order_id
            ? {
                id: session.order_id,
                order_number: session.order_number,
                status: "CONFIRMED",
                payment_status: session.payment_status || "PAID",
              }
            : null);
        if (existingOrder?.id) {
          await applyConfirmedOrderSuccess(existingOrder, session, paymentLabel);
          return;
        }
        const recovered = await recoverCompletedOrder(checkoutId, session, paymentLabel);
        if (recovered) return;
      }

      // 1. Cash on Delivery Flow (only if enabled)
      if (paymentMethod === "cod") {
        setPaymentStage("completing");
        const completeResult: any = await completeCheckoutMutation.mutateAsync({
          checkoutId,
          dto: {
            paymentMethod: "COD",
            idempotencyKey: idempotencyKeyRef.current || undefined,
          },
        });

        const finalizedOrder =
          completeResult?.order || completeResult?.data?.order || completeResult;

        if (!finalizedOrder?.id) {
          throw new Error(
            "Order confirmation was not returned by server. Please check My Orders before retrying."
          );
        }

        await applyConfirmedOrderSuccess(
          finalizedOrder,
          session,
          paymentLabel,
          "Order confirmed!"
        );
        return;
      }

      // 2. Online Payment Flow (UPI, Credit Card, Debit Card, Net Banking, Wallets)
      const intent: any = await checkoutPaymentIntentMutation.mutateAsync({
        checkoutId,
        paymentMethod: "RAZORPAY",
      });

      const razorpayData = intent?.razorpay || intent?.data?.razorpay || intent;
      const razorpayOrderId =
        razorpayData?.orderId ||
        razorpayData?.order_id ||
        razorpayData?.razorpayOrderId ||
        intent?.razorpayOrderId;
      const razorpayKey =
        razorpayData?.keyId ||
        intent?.keyId ||
        process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
      const gatewayAmount =
        Number(razorpayData?.amount) ||
        Math.round(Number(session.grand_total ?? bill.grandTotal) * 100);

      if (!razorpayOrderId || !razorpayKey) {
        throw new Error(
          "Payment gateway session could not be created by the server. Please try again."
        );
      }

      const isSdkLoaded = await loadRazorpayScript();
      if (!isSdkLoaded || typeof window === "undefined" || !window.Razorpay) {
        throw new Error(
          "Unable to load secure payment gateway. Please check your internet connection and retry."
        );
      }

      setPaymentStage("awaiting_gateway");

      const methodHintMap: Record<string, string | undefined> = {
        upi: "upi",
        credit_card: "card",
        debit_card: "card",
        netbanking: "netbanking",
        wallet: "wallet",
      };
      const preferredMethod = methodHintMap[paymentMethod];

      const options: RazorpayOptions & Record<string, any> = {
        key: razorpayKey,
        amount: gatewayAmount,
        currency: razorpayData?.currency || session.currency || "INR",
        name: "Tiding",
        description: `Order Payment • ${session.checkout_code || checkoutId.slice(0, 8)}`,
        order_id: razorpayOrderId,
        prefill: {
          name: customerName.trim() || user?.name || selectedAddress?.recipientName,
          email: user?.email || undefined,
          contact: customerPhone.trim() || selectedAddress?.phone || user?.phone,
        },
        ...(preferredMethod
          ? {
              config: {
                display: {
                  blocks: {
                    preferred: {
                      name: `Pay with ${paymentLabel}`,
                      instruments: [{ method: preferredMethod }],
                    },
                  },
                  sequence: ["block.preferred"],
                  preferences: { show_default_blocks: true },
                },
              },
            }
          : {}),
        theme: { color: "#18A818" },
        modal: {
          escape: true,
          backdropclose: false,
          ondismiss: () => {
            if (hasGatewayOutcomeRef.current) return;
            isSubmittingRef.current = false;
            setPaymentError("Payment was cancelled before completion.");
            setPaymentFlowState("failed");
            scrollToTop();
          },
        },
        handler: async (response: RazorpayHandlerResponse) => {
          // NEVER mark order paid on frontend alone: always verify signature & complete on backend
          hasGatewayOutcomeRef.current = true;
          if (
            !response?.razorpay_payment_id ||
            !response?.razorpay_order_id ||
            !response?.razorpay_signature
          ) {
            isSubmittingRef.current = false;
            const msg = "Incomplete payment confirmation received from gateway.";
            setPaymentError(msg);
            setPaymentFlowState("failed");
            scrollToTop();
            toast.error(msg);
            return;
          }

          const pending = {
            checkoutId,
            paymentId: response.razorpay_payment_id,
            paymentOrderId: response.razorpay_order_id,
            signature: response.razorpay_signature,
            session,
            paymentLabel,
          };
          pendingPaymentRef.current = pending;
          setHasPendingVerification(true);
          await finalizeAuthorizedPayment(pending);
        },
      };

      const rzpInstance = new window.Razorpay(options);
      rzpInstance.on("payment.failed", (failResp: any) => {
        hasGatewayOutcomeRef.current = true;
        isSubmittingRef.current = false;
        const reason =
          failResp?.error?.description ||
          failResp?.error?.reason ||
          "Payment failed at gateway. Please try again.";
        setPaymentError(reason);
        setPaymentFlowState("failed");
        scrollToTop();
      });
      rzpInstance.open();
    } catch (err: any) {
      // If an earlier attempt already completed the checkout & emptied the cart, recover gracefully
      if (checkoutSession?.id) {
        const paymentLabel = getPaymentOptionLabel(paymentMethod);
        const recovered = await recoverCompletedOrder(
          checkoutSession.id,
          checkoutSession,
          paymentLabel
        );
        if (recovered) return;
      }

      isSubmittingRef.current = false;
      const msg =
        err?.message || "Unable to process payment. Please try again.";
      setPaymentError(msg);
      setPaymentFlowState("failed");
      scrollToTop();
      toast.error(msg);
    }
  };

  const handleCancelCheckoutSession = async () => {
    if (checkoutSession?.id && paymentStage !== "verifying" && paymentStage !== "completing") {
      try {
        await cancelCheckoutMutation.mutateAsync(checkoutSession.id);
        setCheckoutSession(null);
        idempotencyKeyRef.current = null;
        toast.info("Checkout payment cancelled.");
      } catch (err: any) {
        toast.error(err?.message || "Could not cancel checkout session.");
      }
    }
    isSubmittingRef.current = false;
    setPaymentFlowState("idle");
    setPaymentError(null);
  };

  const ctaLabel =
    paymentFlowState === "processing"
      ? "Processing..."
      : currentStep === 1
      ? "Proceed to Delivery"
      : currentStep === 2
      ? "Proceed to Payment"
      : paymentMethod === "cod"
      ? `Place Order • ${formatCurrency(effectiveGrandTotal)}`
      : `Pay ${formatCurrency(effectiveGrandTotal)}`;

  const handlePrimaryAction = () => {
    if (currentStep === 1) {
      handleProceedToDelivery();
    } else if (currentStep === 2) {
      handleProceedToPayment();
    } else {
      handlePlaceOrder();
    }
  };

  return (
    <div className="min-h-screen bg-[var(--background)] py-6 sm:py-8 pb-28 lg:pb-12">
      <div className="container mx-auto max-w-7xl px-4 space-y-6">
        <CheckoutPageHeader />

        <CheckoutStepper
          currentStep={currentStep}
          onStepClick={handleStepClick}
          canNavigateToStep={(step) => {
            if (paymentFlowState === "processing") return false;
            if (step === 1) return true;
            if (step === 2) return cartCount > 0;
            if (step === 3) return Boolean(selectedAddress && customerName.trim() && isValidPhone(customerPhone));
            return false;
          }}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column */}
          <div className="lg:col-span-8 space-y-4">
            {currentStep === 1 && (
              <div className="space-y-4">
                <CheckoutItems
                  items={cartItems}
                  onUpdateQuantity={updateQuantity}
                  onRemoveItem={removeItem}
                  appliedCoupon={appliedCoupon}
                  onApplyCoupon={applyCoupon}
                  onRemoveCoupon={removeCoupon}
                />
                <div className="flex justify-start">
                  <Link href="/cart">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-10 px-4 border-[var(--border)] text-xs rounded-xl gap-2 cursor-pointer"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <span>Back to Cart</span>
                    </Button>
                  </Link>
                </div>
              </div>
            )}

            {currentStep === 2 && (
              <div className="space-y-4">
                <CheckoutAddress
                  selectedAddress={selectedAddress}
                  onSelectAddress={setSelectedAddress}
                  customerName={customerName}
                  customerPhone={customerPhone}
                  onChangeCustomerName={(v) => {
                    setCustomerName(v);
                    if (contactError) setContactError(null);
                  }}
                  onChangeCustomerPhone={(v) => {
                    setCustomerPhone(v);
                    if (contactError) setContactError(null);
                  }}
                  selectedInstruction={selectedInstruction}
                  onSelectInstruction={setSelectedInstruction}
                  customNotes={customNotes}
                  onChangeCustomNotes={setCustomNotes}
                  contactError={contactError}
                />

                <div className="flex justify-start">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setCurrentStep(1);
                      scrollToTop();
                    }}
                    className="h-10 px-4 border-[var(--border)] text-xs rounded-xl gap-2 cursor-pointer"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Back to Order Items</span>
                  </Button>
                </div>
              </div>
            )}

            {currentStep === 3 && (
              <div className="space-y-4">
                {/* Address & Contact Summary */}
                {selectedAddress && paymentFlowState === "idle" && (
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-4 sm:p-5 shadow-xs space-y-2">
                    <div className="flex items-center justify-between pb-2 border-b border-[var(--border-light)]">
                      <div className="flex items-center gap-2">
                        <div className="flex h-6.5 w-6.5 items-center justify-center rounded-md bg-[var(--primary-light)] text-[var(--primary)]">
                          <MapPin className="h-3.5 w-3.5" />
                        </div>
                        <span className="text-xs font-bold text-[var(--text-primary)]">
                          Delivering To
                        </span>
                        <span className="rounded bg-[var(--surface-secondary)] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--text-primary)]">
                          {selectedAddress.type}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setCurrentStep(2)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                      >
                        <Edit3 className="h-3 w-3" />
                        <span>Change</span>
                      </button>
                    </div>

                    <div className="text-xs text-[var(--text-secondary)] space-y-0.5">
                      <p className="font-semibold text-[var(--text-primary)]">
                        {customerName} • {customerPhone}
                      </p>
                      <p>
                        {selectedAddress.addressLine1}
                        {selectedAddress.addressLine2
                          ? `, ${selectedAddress.addressLine2}`
                          : ""}
                        {selectedAddress.landmark
                          ? `, Near ${selectedAddress.landmark}`
                          : ""}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {[selectedAddress.city, selectedAddress.state, selectedAddress.pincode]
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                      {(selectedInstruction || customNotes) && (
                        <p className="text-[11px] text-[var(--primary)] pt-1">
                          <span className="text-[var(--text-secondary)]">Note:</span>{" "}
                          {selectedInstruction}
                          {customNotes ? ` (${customNotes})` : ""}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                <PaymentForm
                  selectedMethod={paymentMethod}
                  onSelectMethod={setPaymentMethod}
                  totalAmount={effectiveGrandTotal}
                  flowState={paymentFlowState}
                  processingStage={paymentStage}
                  errorMessage={paymentError}
                  isCodEnabled={isCodEnabled}
                  allowedMethods={checkoutSession?.allowed_payment_methods}
                  walletBalance={user?.walletBalance}
                  canCancel={
                    Boolean(checkoutSession?.id) &&
                    !hasPendingVerification &&
                    paymentStage !== "verifying" &&
                    paymentStage !== "completing"
                  }
                  retryLabel={
                    hasPendingVerification ? "Verify & Confirm Order" : "Retry Payment"
                  }
                  onRetry={() => {
                    setPaymentError(null);
                    if (pendingPaymentRef.current) {
                      void finalizeAuthorizedPayment(pendingPaymentRef.current);
                    } else {
                      setPaymentFlowState("idle");
                      void handlePlaceOrder();
                    }
                  }}
                  onChangeMethodAfterFailure={() => {
                    pendingPaymentRef.current = null;
                    setHasPendingVerification(false);
                    setPaymentError(null);
                    setPaymentFlowState("idle");
                  }}
                  onCancelPayment={handleCancelCheckoutSession}
                />

                {paymentFlowState === "idle" && (
                  <div className="flex justify-start">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setCurrentStep(2);
                        scrollToTop();
                      }}
                      className="h-10 px-4 border-[var(--border)] text-xs rounded-xl gap-2 cursor-pointer"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <span>Back to Delivery Address</span>
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Sticky Order Summary on Desktop */}
          <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
            {currentStep > 1 && <OrderSummaryReview items={cartItems} />}

            <PriceSummary
              bill={bill}
              itemCount={cartCount}
              ctaLabel={ctaLabel}
              onCtaClick={handlePrimaryAction}
              isLoading={paymentFlowState === "processing"}
              disabled={
                paymentFlowState === "processing" ||
                (currentStep === 3 && paymentFlowState === "failed")
              }
              showCtaOnDesktop={
                currentStep !== 3 || paymentFlowState === "idle"
              }
              serverBill={checkoutSession}
            />
          </div>
        </div>
      </div>

      {/* Fixed Mobile Bottom Payment / Proceed Bar */}
      {(currentStep !== 3 || paymentFlowState === "idle") && (
        <MobileStickyCheckoutBar
          grandTotal={effectiveGrandTotal}
          ctaLabel={ctaLabel}
          onCtaClick={handlePrimaryAction}
          isLoading={paymentFlowState === "processing"}
          disabled={paymentFlowState === "processing"}
        />
      )}
    </div>
  );
}
