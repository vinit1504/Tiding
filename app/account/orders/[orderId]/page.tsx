"use client";

import React, { use, useState, useEffect } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Copy,
  Check,
  MapPin,
  Phone,
  CalendarClock,
  Navigation,
  XCircle,
  Headphones,
  Loader2,
  AlertCircle,
  Package,
  RefreshCw,
} from "lucide-react";
import { AccountLayout } from "@/components/account/account-layout";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { OrderStatusBadge, getOrderStatusInfo } from "@/components/orders/order-status-badge";
import { OrderTimeline } from "@/components/orders/OrderTimeline";
import { OrderSummary } from "@/components/orders/OrderSummary";
import { InvoiceButton } from "@/components/orders/InvoiceButton";
import { useAuth } from "@/hooks/use-auth";
import {
  useOrderDetailQuery,
  useOrderTrackingEventsQuery,
  useOrderTrackingSummaryQuery,
  useCancelOrderMutation,
} from "@/queries/order/use-order-queries";
import {
  extractOrderAddress,
  formatPaymentMethodLabel,
  formatPaymentStatusLabel,
  isOrderCancellable,
  isTerminalOrderStatus,
} from "@/lib/utils/order-helpers";
import { toast } from "sonner";

export default function OrderDetailsPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = use(params);
  const { isAuthenticated, isMounted, openLogin } = useAuth();
  const [copiedId, setCopiedId] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  const {
    data: order,
    isLoading,
    isError,
    refetch,
  } = useOrderDetailQuery(orderId);

  const { data: trackingEvents = [] } = useOrderTrackingEventsQuery(orderId, {
    enabled: Boolean(orderId),
    refetchInterval: false,
  });

  const { data: trackingSummary } = useOrderTrackingSummaryQuery(orderId, {
    enabled: Boolean(orderId),
    refetchInterval: false,
  });

  const cancelOrderMutation = useCancelOrderMutation();

  useEffect(() => {
    if (isMounted && !isAuthenticated) {
      openLogin(`/account/orders/${orderId}`);
    }
  }, [isMounted, isAuthenticated, openLogin, orderId]);

  const handleCopyOrderId = (text: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedId(true);
      toast.success("Order ID copied!");
      setTimeout(() => setCopiedId(false), 2000);
    }
  };

  const handleConfirmCancel = async () => {
    try {
      await cancelOrderMutation.mutateAsync({
        orderId,
        reason: cancelReason.trim() || "Customer requested cancellation",
      });
      toast.success("Order cancelled successfully.");
      setCancelDialogOpen(false);
      refetch();
    } catch (err: any) {
      toast.error(err?.message || "Unable to cancel order. Please contact support.");
    }
  };

  if (!isMounted || (isLoading && !order)) {
    return (
      <AccountLayout activeTab="orders" mainClassName="space-y-4">
        <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
          <Skeleton className="h-6 w-48 rounded" />
          <Skeleton className="h-4 w-72 rounded" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <Skeleton className="h-40 rounded-2xl" />
            <Skeleton className="h-40 rounded-2xl" />
          </div>
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      </AccountLayout>
    );
  }

  if (!isAuthenticated) {
    return (
      <AccountLayout activeTab="orders">
        <div className="rounded-2xl border border-[var(--border)] bg-white p-8 text-center space-y-4">
          <Package className="h-10 w-10 mx-auto text-[var(--primary)]" />
          <h1 className="text-lg font-bold text-[var(--text-primary)]">
            Sign in to view order details
          </h1>
          <Button
            onClick={() => openLogin(`/account/orders/${orderId}`)}
            className="h-10 px-5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-bold cursor-pointer"
          >
            Sign In
          </Button>
        </div>
      </AccountLayout>
    );
  }

  if (isError || !order) {
    return (
      <AccountLayout activeTab="orders">
        <div className="rounded-2xl border border-[var(--border)] bg-white p-8 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
            <AlertCircle className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg font-bold text-[var(--text-primary)]">
              Order Not Found
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
              We couldn&apos;t load details for this order. It may not exist or you may not have access.
            </p>
          </div>
          <div className="flex items-center justify-center gap-2.5">
            <Button
              variant="outline"
              onClick={() => refetch()}
              className="h-9 px-4 rounded-xl text-xs font-semibold gap-1.5 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </Button>
            <Link href="/orders">
              <Button className="h-9 px-4 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-bold cursor-pointer">
                Back to Orders
              </Button>
            </Link>
          </div>
        </div>
      </AccountLayout>
    );
  }

  const orderNumber = order.orderNumber || order.order_number || order.id;
  const effectiveStatus = trackingSummary?.status || order.status;
  const statusInfo = getOrderStatusInfo(effectiveStatus);
  const paymentMethodLabel = formatPaymentMethodLabel(
    order.paymentMethod || order.payment_method
  );
  const paymentStatus = formatPaymentStatusLabel(
    order.paymentStatus || order.payment_status
  );
  const addr = extractOrderAddress(order);
  const createdIso = order.createdAt || order.created_at || order.placed_at;
  const formattedDate = createdIso
    ? new Date(createdIso).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
    : "Recent order";

  const isTerminal = isTerminalOrderStatus(effectiveStatus);
  const cancellable = isOrderCancellable(order) && !isTerminal;
  const pdfUrl =
    order.pdf_url || order.pdfUrl || order.invoice_url || order.invoiceUrl || null;
  const invoiceNumber = order.invoice_number || order.invoiceNumber || null;

  const partner =
    trackingSummary?.assignedPartner ||
    order.assignedPartner ||
    order.deliveryPartner ||
    null;

  const events =
    trackingEvents.length > 0
      ? trackingEvents
      : trackingSummary?.events || order.events || [];

  return (
    <AccountLayout activeTab="orders" mainClassName="space-y-5">
      {/* Top Breadcrumb + Header Card */}
      <div className="rounded-2xl border border-[var(--border)] bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/orders"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--primary)]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to My Orders</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            {!isTerminal && (
              <Link href={`/account/orders/${order.id}/track`}>
                <Button className="h-9 px-4 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-bold gap-1.5 cursor-pointer">
                  <Navigation className="h-3.5 w-3.5" />
                  <span>Track Live Order</span>
                </Button>
              </Link>
            )}

            {isTerminal && (
              <Link href={`/account/orders/${order.id}/track`}>
                <Button
                  variant="outline"
                  className="h-9 px-4 rounded-xl border-[var(--border)] text-xs font-semibold gap-1.5 cursor-pointer"
                >
                  <Navigation className="h-3.5 w-3.5 text-[var(--primary)]" />
                  <span>View Tracking Log</span>
                </Button>
              </Link>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-[var(--border-light)]">
          <div className="flex items-start gap-3">
            <OrderStatusBadge status={effectiveStatus} className="h-10 w-10" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl font-extrabold text-[var(--text-primary)]">
                  {statusInfo.title}
                </h1>
                <button
                  type="button"
                  onClick={() => handleCopyOrderId(orderNumber)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-2.5 py-0.5 font-mono text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
                >
                  <span>#{orderNumber}</span>
                  {copiedId ? (
                    <Check className="h-3 w-3 text-[var(--primary)]" />
                  ) : (
                    <Copy className="h-3 w-3 text-[var(--text-muted)]" />
                  )}
                </button>
              </div>
              <p className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5 mt-1">
                <CalendarClock className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                <span>Placed on {formattedDate}</span>
              </p>
            </div>
          </div>

          {/* Payment Badge */}
          <div className="flex items-center gap-2 self-start sm:self-center">
            <span className="rounded-lg bg-[var(--surface-secondary)] border border-[var(--border)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]">
              {paymentMethodLabel}
            </span>
            <span
              className={`rounded-lg px-2.5 py-1 text-xs font-bold uppercase ${
                paymentStatus.tone === "paid"
                  ? "bg-emerald-100 text-emerald-800"
                  : paymentStatus.tone === "failed"
                  ? "bg-rose-100 text-rose-800"
                  : paymentStatus.tone === "refunded"
                  ? "bg-sky-100 text-sky-800"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {paymentStatus.label}
            </span>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Progress Timeline + Delivery Address */}
        <div className="lg:col-span-7 space-y-5">
          {/* Timeline */}
          <section className="rounded-2xl border border-[var(--border)] bg-white p-5 shadow-xs space-y-4">
            <h2 className="text-sm sm:text-base font-bold text-[var(--text-primary)] pb-2.5 border-b border-[var(--border-light)]">
              Order Progress Timeline
            </h2>
            <OrderTimeline
              currentStatus={effectiveStatus}
              events={events}
              supportedStatuses={
                trackingSummary?.supportedStatuses || order.supportedStatuses
              }
              hasAssignedPartner={Boolean(partner)}
              placedAt={createdIso}
              deliveredAt={order.deliveredAt || order.delivered_at}
              partnerName={partner?.name}
              etaMinutes={trackingSummary?.orderTiming?.estimatedMinutesRemaining}
              distanceKm={trackingSummary?.distanceRemainingKm}
            />
          </section>

          {/* Delivery Address */}
          <section className="rounded-2xl border border-[var(--border)] bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center gap-2 pb-2.5 border-b border-[var(--border-light)]">
              <MapPin className="h-4 w-4 text-[var(--primary)]" />
              <h2 className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
                Delivery Address
              </h2>
            </div>

            <div className="space-y-1 text-xs sm:text-sm">
              {addr.recipientName && (
                <p className="font-bold text-[var(--text-primary)]">
                  {addr.recipientName}
                </p>
              )}
              <p className="text-[var(--text-secondary)] leading-relaxed">
                {addr.fullAddress}
              </p>
              {addr.recipientPhone && (
                <p className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5 pt-1">
                  <Phone className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  <span>{addr.recipientPhone}</span>
                </p>
              )}
              {(order.deliveryInstructions ||
                order.delivery_instructions ||
                order.notes) && (
                <p className="text-xs text-[var(--primary)] pt-1">
                  <span className="text-[var(--text-secondary)]">
                    Instructions:
                  </span>{" "}
                  {order.deliveryInstructions ||
                    order.delivery_instructions ||
                    order.notes}
                </p>
              )}
            </div>
          </section>
        </div>

        {/* Right: Order Items, Bill Summary, Invoice, Cancel, Support */}
        <div className="lg:col-span-5 space-y-5">
          <OrderSummary order={order} showItems={true} />

          {/* Actions Card */}
          <div className="rounded-2xl border border-[var(--border)] bg-white p-5 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-[var(--text-primary)] pb-2 border-b border-[var(--border-light)]">
              Invoice &amp; Support
            </h3>

            <InvoiceButton
              orderId={order.id}
              orderNumber={orderNumber}
              orderStatus={effectiveStatus}
              pdfUrl={pdfUrl}
              invoiceNumber={invoiceNumber}
              showBadge={true}
            />

            <div className="pt-2 border-t border-[var(--border-light)] flex flex-col sm:flex-row gap-2.5">
              <Link href={`/contact?orderId=${order.id}`} className="flex-1">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full h-10 rounded-xl border-[var(--border)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-secondary)] gap-2 cursor-pointer"
                >
                  <Headphones className="h-4 w-4 text-[var(--primary)]" />
                  <span>Contact Support</span>
                </Button>
              </Link>

              {cancellable && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCancelDialogOpen(true)}
                  className="flex-1 h-10 rounded-xl border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-50 gap-2 cursor-pointer"
                >
                  <XCircle className="h-4 w-4" />
                  <span>Cancel Order</span>
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Cancel Order Confirmation Dialog */}
      <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <DialogContent className="max-w-md rounded-2xl bg-white p-6 space-y-4">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-[var(--text-primary)]">
              Cancel Order #{orderNumber}?
            </DialogTitle>
          </DialogHeader>
          <p className="text-xs text-[var(--text-secondary)]">
            If you have already paid online, your refund will be processed automatically to your original payment method.
          </p>
          <div className="space-y-1.5">
            <label
              htmlFor="cancel-reason"
              className="text-xs font-medium text-[var(--text-primary)]"
            >
              Reason for cancellation (optional)
            </label>
            <input
              id="cancel-reason"
              type="text"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="e.g. Ordered by mistake, address change..."
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] text-xs focus:bg-white focus:border-[var(--primary)]"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCancelDialogOpen(false)}
              className="h-9 px-4 rounded-xl text-xs cursor-pointer"
            >
              Keep Order
            </Button>
            <Button
              type="button"
              onClick={handleConfirmCancel}
              disabled={cancelOrderMutation.isPending}
              className="h-9 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold gap-1.5 cursor-pointer"
            >
              {cancelOrderMutation.isPending && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              )}
              <span>Confirm Cancellation</span>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </AccountLayout>
  );
}
