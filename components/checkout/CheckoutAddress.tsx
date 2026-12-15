"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  MapPin,
  Plus,
  CheckCircle2,
  Home,
  Briefcase,
  Phone,
  User,
  Pencil,
  Navigation,
  MessageSquare,
  PhoneCall,
  BellOff,
  DoorClosed,
  Handshake,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { useCustomerAddressesQuery } from "@/queries/customer/use-address-queries";
import { AddAddressDialog } from "./add-address-dialog";
import { AddressCardData } from "./delivery-address-section";
import { useAtomValue } from "jotai";
import { deliveryLocationAtom, userProfileAtom } from "@/stores";
import { isValidPhone } from "@/lib/validators";
import { toast } from "sonner";

export interface CheckoutAddressProps {
  selectedAddress: AddressCardData | null;
  onSelectAddress: (address: AddressCardData) => void;
  customerName: string;
  customerPhone: string;
  onChangeCustomerName: (name: string) => void;
  onChangeCustomerPhone: (phone: string) => void;
  selectedInstruction: string;
  onSelectInstruction: (instruction: string) => void;
  customNotes: string;
  onChangeCustomNotes: (notes: string) => void;
  contactError?: string | null;
}

const INSTRUCTION_OPTIONS = [
  { id: "Leave at door", label: "Leave at door", icon: DoorClosed },
  { id: "Call before delivery", label: "Call before delivery", icon: PhoneCall },
  { id: "Hand it to me", label: "Hand it to me", icon: Handshake },
  { id: "Don't ring bell", label: "Don't ring bell", icon: BellOff },
];

export function CheckoutAddress({
  selectedAddress,
  onSelectAddress,
  customerName,
  customerPhone,
  onChangeCustomerName,
  onChangeCustomerPhone,
  selectedInstruction,
  onSelectInstruction,
  customNotes,
  onChangeCustomNotes,
  contactError,
}: CheckoutAddressProps) {
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isChangingAddress, setIsChangingAddress] = useState(false);
  const [addressToEdit, setAddressToEdit] = useState<AddressCardData | null>(null);
  const [detectedCoords, setDetectedCoords] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  const location = useAtomValue(deliveryLocationAtom);
  const user = useAtomValue(userProfileAtom);
  const { data: addressList, isLoading: isLoadingAddresses } =
    useCustomerAddressesQuery();

  const savedAddresses: AddressCardData[] = useMemo(() => {
    if (!addressList || addressList.length === 0) return [];
    return addressList.map((a: any) => ({
      id: a.id,
      type: a.address_type || "HOME",
      recipientName: a.recipient_name || user?.name || "",
      phone: a.recipient_phone || user?.phone || "",
      addressLine1: a.address_line_1 || "",
      addressLine2: a.address_line_2 || "",
      city: a.city_name || a.city || location.city || "",
      state: a.state_name || a.state || location.state || "",
      pincode: a.pincode || location.pincode || "",
      landmark: a.landmark || "",
      latitude: a.latitude ? Number(a.latitude) : undefined,
      longitude: a.longitude ? Number(a.longitude) : undefined,
    }));
  }, [addressList, location.city, location.pincode, location.state, user?.name, user?.phone]);

  // Auto-select default/first saved address when addresses load and none is selected
  useEffect(() => {
    if (!selectedAddress && savedAddresses.length > 0) {
      const defaultIdx = addressList?.findIndex((a: any) => a.is_default || a.is_default_shipping) ?? 0;
      const chosen = savedAddresses[defaultIdx >= 0 ? defaultIdx : 0];
      onSelectAddress(chosen);
      if (!customerName && chosen.recipientName) {
        onChangeCustomerName(chosen.recipientName);
      }
      if (!customerPhone && chosen.phone) {
        onChangeCustomerPhone(chosen.phone);
      }
    }
  }, [
    selectedAddress,
    savedAddresses,
    addressList,
    onSelectAddress,
    customerName,
    customerPhone,
    onChangeCustomerName,
    onChangeCustomerPhone,
  ]);

  // Pre-fill customer name/phone from selected address or user profile if empty
  useEffect(() => {
    if (!customerName && (selectedAddress?.recipientName || user?.name)) {
      onChangeCustomerName(selectedAddress?.recipientName || user?.name || "");
    }
    if (!customerPhone && (selectedAddress?.phone || user?.phone)) {
      onChangeCustomerPhone(selectedAddress?.phone || user?.phone || "");
    }
  }, [
    selectedAddress,
    user?.name,
    user?.phone,
    customerName,
    customerPhone,
    onChangeCustomerName,
    onChangeCustomerPhone,
  ]);

  const handleOpenAdd = () => {
    setAddressToEdit(null);
    setDetectedCoords(null);
    setIsAddOpen(true);
  };

  const handleDetectLocation = () => {
    if (typeof window === "undefined" || !navigator.geolocation) {
      toast.error("Geolocation is not supported by your browser");
      handleOpenAdd();
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        setDetectedCoords({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        setAddressToEdit(null);
        setIsAddOpen(true);
      },
      () => {
        setIsLocating(false);
        toast.info("Could not detect GPS. Please pin your address on the map.");
        handleOpenAdd();
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const handleOpenEdit = (addr: AddressCardData, e: React.MouseEvent) => {
    e.stopPropagation();
    setAddressToEdit(addr);
    setDetectedCoords(
      addr.latitude && addr.longitude
        ? { latitude: addr.latitude, longitude: addr.longitude }
        : null
    );
    setIsAddOpen(true);
  };

  const handleSelectAddress = (addr: AddressCardData) => {
    onSelectAddress(addr);
    if (addr.recipientName) onChangeCustomerName(addr.recipientName);
    if (addr.phone) onChangeCustomerPhone(addr.phone);
    setIsChangingAddress(false);
  };

  const phoneIsValid = !customerPhone || isValidPhone(customerPhone);

  return (
    <div className="space-y-4">
      {/* Delivery Address Card */}
      <section
        aria-labelledby="checkout-address-heading"
        className="rounded-2xl border border-[var(--border)] bg-white p-4 sm:p-5 shadow-xs space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-[var(--border-light)] gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary-light)] text-[var(--primary)]">
              <MapPin className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2
                id="checkout-address-heading"
                className="text-sm sm:text-base font-bold text-[var(--text-primary)]"
              >
                Delivery Address
              </h2>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Select or add your delivery address
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDetectLocation}
              disabled={isLocating}
              className="h-8.5 px-3 rounded-xl border-emerald-200 bg-emerald-50/70 text-[#0c831f] hover:bg-emerald-100 text-xs font-medium gap-1.5 cursor-pointer"
            >
              <Navigation
                className={`h-3.5 w-3.5 ${isLocating ? "animate-spin" : ""}`}
              />
              <span>{isLocating ? "Locating..." : "Detect GPS"}</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleOpenAdd}
              className="h-8.5 px-3 rounded-xl border-[var(--primary)] text-[var(--primary)] hover:bg-[var(--primary-light)] text-xs font-semibold gap-1.5 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Address</span>
            </Button>
          </div>
        </div>

        {/* Loading skeleton */}
        {isLoadingAddresses && !addressList ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" aria-busy="true">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="p-4 rounded-xl border border-[var(--border)] space-y-2.5"
              >
                <div className="flex justify-between">
                  <Skeleton className="h-5 w-16 rounded" />
                  <Skeleton className="h-4 w-14 rounded" />
                </div>
                <Skeleton className="h-4 w-32 rounded" />
                <Skeleton className="h-3.5 w-full rounded" />
                <Skeleton className="h-3.5 w-2/3 rounded" />
              </div>
            ))}
          </div>
        ) : savedAddresses.length === 0 ? (
          /* Empty state when user has no saved addresses */
          <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-secondary)]/60 p-5 text-center space-y-3">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[var(--primary-light)] text-[var(--primary)]">
              <MapPin className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                No saved delivery address found
              </p>
              <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
                Add your house, flat, or office address so our delivery partner can reach you accurately.
              </p>
            </div>
            <Button
              type="button"
              onClick={handleOpenAdd}
              className="h-9 px-4 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-semibold gap-1.5 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Delivery Address</span>
            </Button>
          </div>
        ) : !isChangingAddress && selectedAddress ? (
          /* Selected address summary with Change button */
          <div className="rounded-xl border border-[var(--primary)] bg-[var(--primary-light)]/35 p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 rounded-md bg-white border border-[var(--border)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--text-primary)]">
                  {selectedAddress.type?.toUpperCase() === "WORK" ? (
                    <Briefcase className="h-3 w-3 text-[var(--primary)]" />
                  ) : (
                    <Home className="h-3 w-3 text-[var(--primary)]" />
                  )}
                  {selectedAddress.type || "HOME"}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--primary)]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Delivering here
                </span>
              </div>
              <p className="text-sm font-bold text-[var(--text-primary)]">
                {selectedAddress.recipientName}
              </p>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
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
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={(e) => handleOpenEdit(selectedAddress, e)}
                className="h-8 px-2.5 rounded-lg border-[var(--border)] bg-white text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-secondary)] gap-1 cursor-pointer"
              >
                <Pencil className="h-3 w-3" />
                <span>Edit</span>
              </Button>
              {savedAddresses.length > 1 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsChangingAddress(true)}
                  className="h-8 px-3 rounded-lg border-[var(--primary)] bg-white text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary-light)] cursor-pointer"
                >
                  Change
                </Button>
              )}
            </div>
          </div>
        ) : (
          /* Saved addresses selection grid */
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {savedAddresses.map((addr) => {
                const isSelected = selectedAddress?.id === addr.id;
                const isWork = addr.type?.toUpperCase() === "WORK";

                return (
                  <div
                    key={addr.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSelectAddress(addr)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleSelectAddress(addr);
                      }
                    }}
                    className={`relative flex flex-col justify-between p-4 rounded-xl border transition-all cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--primary)] outline-none ${
                      isSelected
                        ? "border-[var(--primary)] bg-[var(--primary-light)]/40 shadow-xs"
                        : "border-[var(--border)] hover:border-[var(--primary)]/50 bg-white"
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-[var(--surface-secondary)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-primary)] uppercase">
                          {isWork ? (
                            <Briefcase className="h-3 w-3" />
                          ) : (
                            <Home className="h-3 w-3" />
                          )}
                          {addr.type}
                        </span>
                        {isSelected ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--primary)]">
                            <CheckCircle2 className="h-4 w-4 fill-[var(--primary)] text-white" />
                            Selected
                          </span>
                        ) : (
                          <span className="text-[11px] text-[var(--text-muted)]">
                            Select
                          </span>
                        )}
                      </div>
                      <div>
                        <h4 className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                          {addr.recipientName}
                        </h4>
                        <p className="text-xs text-[var(--text-secondary)] line-clamp-2 mt-0.5 leading-relaxed">
                          {addr.addressLine1}
                          {addr.addressLine2 ? `, ${addr.addressLine2}` : ""}
                          {addr.landmark ? `, Near ${addr.landmark}` : ""}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                          {[addr.city, addr.state, addr.pincode]
                            .filter(Boolean)
                            .join(", ")}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)] pt-2.5 mt-2.5 border-t border-[var(--border-light)]">
                      {addr.phone ? (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3 w-3" />
                          {addr.phone}
                        </span>
                      ) : (
                        <span />
                      )}
                      <button
                        type="button"
                        onClick={(e) => handleOpenEdit(addr, e)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-medium text-[var(--primary)] hover:bg-[var(--primary-light)] cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>Edit</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            {selectedAddress && isChangingAddress && (
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsChangingAddress(false)}
                  className="text-xs text-[var(--text-secondary)] cursor-pointer"
                >
                  Done
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Customer Name & Phone Number */}
        <div className="pt-3 border-t border-[var(--border-light)] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
              Recipient Contact Details
            </h3>
            <span className="text-[11px] text-[var(--text-muted)]">
              Used for delivery updates &amp; OTP
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="checkout-customer-name"
                className="block text-[11px] font-medium text-[var(--text-secondary)]"
              >
                Customer Name <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-muted)]" />
                <Input
                  id="checkout-customer-name"
                  type="text"
                  value={customerName}
                  onChange={(e) => onChangeCustomerName(e.target.value)}
                  placeholder="Full name"
                  className="h-10 pl-9 rounded-xl border-[var(--border)] bg-[var(--surface-secondary)] focus:bg-white text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="checkout-customer-phone"
                className="block text-[11px] font-medium text-[var(--text-secondary)]"
              >
                Phone Number <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-muted)]" />
                <Input
                  id="checkout-customer-phone"
                  type="tel"
                  inputMode="tel"
                  value={customerPhone}
                  onChange={(e) => onChangeCustomerPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className={`h-10 pl-9 rounded-xl border-[var(--border)] bg-[var(--surface-secondary)] focus:bg-white text-xs ${
                    !phoneIsValid ? "border-rose-400 focus:border-rose-500" : ""
                  }`}
                />
              </div>
              {!phoneIsValid && (
                <p className="text-[11px] text-rose-600">
                  Enter a valid 10-digit Indian phone number
                </p>
              )}
            </div>
          </div>

          {contactError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{contactError}</span>
            </div>
          )}
        </div>
      </section>

      {/* Delivery Instructions Card */}
      <section
        aria-labelledby="checkout-instructions-heading"
        className="rounded-2xl border border-[var(--border)] bg-white p-4 sm:p-5 shadow-xs space-y-3.5"
      >
        <div className="flex items-center gap-2.5 pb-2 border-b border-[var(--border-light)]">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--primary-light)] text-[var(--primary)]">
            <MessageSquare className="h-4 w-4" />
          </div>
          <div>
            <h2
              id="checkout-instructions-heading"
              className="text-sm sm:text-base font-bold text-[var(--text-primary)]"
            >
              Delivery Instructions
            </h2>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Guide our delivery partner for smooth doorstep drop-off
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {INSTRUCTION_OPTIONS.map(({ id, label, icon: Icon }) => {
            const isSelected = selectedInstruction === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectInstruction(id)}
                className={`p-2.5 rounded-xl border text-xs flex flex-col items-center justify-center gap-1.5 transition-all text-center cursor-pointer ${
                  isSelected
                    ? "border-[var(--primary)] bg-[var(--primary-light)] text-[var(--text-primary)] font-semibold shadow-2xs"
                    : "border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--primary)]/40 hover:bg-[var(--surface-secondary)]"
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${
                    isSelected ? "text-[var(--primary)]" : "text-[var(--text-muted)]"
                  }`}
                />
                <span className="line-clamp-1">{label}</span>
              </button>
            );
          })}
        </div>

        <div>
          <label htmlFor="checkout-custom-notes" className="sr-only">
            Additional delivery notes
          </label>
          <input
            id="checkout-custom-notes"
            type="text"
            maxLength={250}
            value={customNotes}
            onChange={(e) => onChangeCustomNotes(e.target.value)}
            placeholder="Additional notes (e.g. Leave with security guard, gate code...)"
            className="w-full h-10 px-3.5 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--primary)] focus:bg-white transition-all"
          />
        </div>
      </section>

      <AddAddressDialog
        open={isAddOpen}
        onOpenChange={(isOpen) => {
          setIsAddOpen(isOpen);
          if (!isOpen) {
            setAddressToEdit(null);
            setDetectedCoords(null);
          }
        }}
        addressToEdit={addressToEdit}
        initialCoordinates={detectedCoords}
        onAddressSaved={(saved) => {
          handleSelectAddress(saved);
          setAddressToEdit(null);
          setDetectedCoords(null);
        }}
        onAddressCreated={(created) => {
          handleSelectAddress({
            id: created.id,
            type: created.type || "HOME",
            recipientName: created.recipientName || created.recipient_name || "",
            phone: created.phone || created.recipient_phone || "",
            addressLine1: created.addressLine1 || created.address_line_1 || "",
            addressLine2: created.addressLine2 || created.address_line_2 || "",
            city: created.city || "",
            state: created.state || "",
            pincode: created.pincode || "",
            landmark: created.landmark || "",
            latitude: created.latitude,
            longitude: created.longitude,
          });
          setAddressToEdit(null);
        }}
      />
    </div>
  );
}
