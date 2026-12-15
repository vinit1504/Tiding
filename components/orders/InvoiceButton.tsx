"use client";

import React from "react";
import {
  OrderInvoiceActions,
  OrderInvoiceActionsProps,
} from "./order-invoice-actions";

export type InvoiceButtonProps = OrderInvoiceActionsProps;

export function InvoiceButton(props: InvoiceButtonProps) {
  return <OrderInvoiceActions {...props} />;
}
