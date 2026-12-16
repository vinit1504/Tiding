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
  Search,
  Star,
  ChevronDown,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import {
  useCustomerAddressesQuery,
  useSetDefaultAddressMutation,
} from "@/queries/customer/use-address-queries";
import { isUuid } from "@/lib/api/catalog-service";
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

interface AddressCardExtended extends AddressCardData {
  isDefault?: boolean;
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
  const [addressSearch, setAddressSearch] = useState("");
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
  const setDefaultAddressMutation = useSetDefaultAddressMutation();

  const savedAddresses: AddressCardExtended[] = useMemo(() => {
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
      isDefault: Boolean(a.is_default || a.is_default_shipping),
    }));
  }, [addressList, location.city, location.pincode, location.state, user?.name, user?.phone]);

  const filteredAddresses = useMemo(() => {
    const q = addressSearch.trim().toLowerCase();
    if (!q) return savedAddresses;
    return savedAddresses.filter((addr) =>
      [
        addr.type,
        addr.recipientName,
        addr.addressLine1,
        addr.addressLine2,
        addr.landmark,
        addr.city,
        addr.state,
        addr.pincode,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [savedAddresses, addressSearch]);

  // Auto-select default/first saved address when addresses load and none is selected
  useEffect(() => {
    if (!selectedAddress && savedAddresses.length > 0) {
      const defaultIdx = savedAddresses.findIndex((a) => a.isDefault);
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
        toast.success("Location detected! Auto-filling city, state & pincode...");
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

  const handleSetDefault = async (addr: AddressCardExtended, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isUuid(addr.id)) return;
    try {
      await setDefaultAddressMutation.mutateAsync(addr.id);
      toast.success("Default delivery address updated");
    } catch {
      toast.error("Could not update default address");
    }
  };

  const handleSelectAddress = (addr: AddressCardData) => {
    onSelectAddress(addr);
    if (addr.recipientName) onChangeCustomerName(addr.recipientName);
    if (addr.phone) onChangeCustomerPhone(addr.phone);
    setIsChangingAddress(false);
    setAddressSearch("");
  };

  const phoneIsValid = !customerPhone || isValidPhone(customerPhone);

  const getAddressTypeBadgeStyle = (type: string) => {
    const t = type?.toUpperCase();
    if (t === "WORK") {
      return "bg-sky-50 text-sky-700 border-sky-200";
    }
    if (t === "OTHER") {
      return "bg-amber-50 text-amber-700 border-amber-200";
    }
    return "bg-emerald-50 text-[#0c831f] border-emerald-200";
  };

  return (
    <div className="space-y-4">
      {/* Delivery Address Card */}
      <section
        aria-labelledby="checkout-address-heading"
        className="rounded-2xl border border-[var(--border)] bg-white p-4 sm:p-6 shadow-xs space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3.5 border-b border-[var(--border-light)] gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#18A818] to-[#0c831f] text-white shadow-xs">
              <MapPin className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2
                  id="checkout-address-heading"
                  className="text-sm sm:text-base font-bold text-[var(--text-primary)]"
                >
                  Select Delivery Address
                </h2>
                {savedAddresses.length > 0 && (
                  <span className="rounded-full bg-[var(--surface-secondary)] border border-[var(--border)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-secondary)]">
                    {savedAddresses.length} saved
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Choose a saved address or auto-fill a new one with GPS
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
              className="h-9 px-3 rounded-xl border-emerald-200 bg-emerald-50/70 text-[#0c831f] hover:bg-emerald-100 text-xs font-semibold gap-1.5 cursor-pointer"
            >
              {isLocating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Navigation className="h-3.5 w-3.5" />
              )}
              <span>{isLocating ? "Detecting..." : "Use Current Location"}</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleOpenAdd}
              className="h-9 px-3 rounded-xl border-[var(--primary)] text-[var(--primary)] hover:bg-[var(--primary-light)] text-xs font-semibold gap-1.5 cursor-pointer"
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
                className="p-4 rounded-2xl border border-[var(--border)] space-y-2.5"
              >
                <div className="flex justify-between">
                  <Skeleton className="h-5 w-16 rounded-full" />
                  <Skeleton className="h-5 w-5 rounded-full" />
                </div>
                <Skeleton className="h-4 w-32 rounded" />
                <Skeleton className="h-3.5 w-full rounded" />
                <Skeleton className="h-3.5 w-2/3 rounded" />
              </div>
            ))}
          </div>
        ) : savedAddresses.length === 0 ? (
          /* Empty state when user has no saved addresses */
          <div className="rounded-2xl border-2 border-dashed border-emerald-200 bg-gradient-to-br from-[#EAF8EA]/50 via-white to-white p-6 text-center space-y-3.5">
            <div className="mx-auto flex h-13 w-13 items-center justify-center rounded-2xl bg-[var(--primary-light)] text-[var(--primary)] border border-emerald-200">
              <MapPin className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <p className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
                Set your first delivery address
              </p>
              <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto leading-relaxed">
                Use your current location to auto-fill pincode, city &amp; state automatically, or pin your exact doorstep on the map.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
              <Button
                type="button"
                onClick={handleDetectLocation}
                disabled={isLocating}
                className="w-full sm:w-auto h-10 px-4 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-bold gap-1.5 cursor-pointer shadow-xs"
              >
                {isLocating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Navigation className="h-3.5 w-3.5" />
                )}
                <span>Auto-fill with Current Location</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleOpenAdd}
                className="w-full sm:w-auto h-10 px-4 rounded-xl border-[var(--border)] text-xs font-semibold gap-1.5 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Address Manually</span>
              </Button>
            </div>
          </div>
        ) : !isChangingAddress && selectedAddress ? (
          /* Selected address card with polished summary & Change selector trigger */
          <div className="rounded-2xl border-2 border-[var(--primary)] bg-gradient-to-br from-[#EAF8EA]/60 via-white to-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 shadow-xs">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] text-white shadow-2xs mt-0.5">
                {selectedAddress.type?.toUpperCase() === "WORK" ? (
                  <Briefcase className="h-4.5 w-4.5" />
                ) : selectedAddress.type?.toUpperCase() === "OTHER" ? (
                  <MapPin className="h-4.5 w-4.5" />
                ) : (
                  <Home className="h-4.5 w-4.5" />
                )}
              </div>

              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${getAddressTypeBadgeStyle(
                      selectedAddress.type
                    )}`}
                  >
                    {selectedAddress.type || "HOME"}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/10 px-2 py-0.5 text-[10px] font-bold text-[#0c831f]">
                    <CheckCircle2 className="h-3 w-3" />
                    Delivering Here
                  </span>
                </div>

                <p className="text-sm font-bold text-[var(--text-primary)]">
                  {selectedAddress.recipientName}
                  {selectedAddress.phone && (
                    <span className="ml-2 text-xs font-medium text-[var(--text-secondary)]">
                      • {selectedAddress.phone}
                    </span>
                  )}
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

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {selectedAddress.city && (
                    <span className="rounded-md bg-[var(--surface-secondary)] border border-[var(--border)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)]">
                      {selectedAddress.city}
                    </span>
                  )}
                  {selectedAddress.state && (
                    <span className="rounded-md bg-[var(--surface-secondary)] border border-[var(--border)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)]">
                      {selectedAddress.state}
                    </span>
                  )}
                  {selectedAddress.pincode && (
                    <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-mono text-[11px] font-bold text-[#0c831f]">
                      {selectedAddress.pincode}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-end sm:self-start">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={(e) => handleOpenEdit(selectedAddress, e)}
                className="h-8.5 px-3 rounded-xl border-[var(--border)] bg-white text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-secondary)] gap-1 cursor-pointer"
              >
                <Pencil className="h-3 w-3" />
                <span>Edit</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsChangingAddress(true)}
                className="h-8.5 px-3 rounded-xl border-[var(--primary)] bg-white text-xs font-bold text-[var(--primary)] hover:bg-[var(--primary-light)] gap-1 cursor-pointer"
              >
                <span>{savedAddresses.length > 1 ? "Change Address" : "All Addresses"}</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ) : (
          /* Enhanced Select Address Picker Grid */
          <div className="space-y-3.5">
            {savedAddresses.length >= 3 && (
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-muted)]" />
                <Input
                  type="text"
                  value={addressSearch}
                  onChange={(e) => setAddressSearch(e.target.value)}
                  placeholder="Search saved addresses by area, city or pincode..."
                  className="h-9.5 pl-9 rounded-xl border-[var(--border)] bg-[var(--surface-secondary)] focus:bg-white text-xs"
                />
              </div>
            )}

            <div
              role="radiogroup"
              aria-label="Saved delivery addresses"
              className="grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              {filteredAddresses.map((addr) => {
                const isSelected = selectedAddress?.id === addr.id;
                const isWork = addr.type?.toUpperCase() === "WORK";

                return (
                  <div
                    key={addr.id}
                    role="radio"
                    aria-checked={isSelected}
                    tabIndex={0}
                    onClick={() => handleSelectAddress(addr)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleSelectAddress(addr);
                      }
                    }}
                    className={`group relative flex flex-col justify-between p-4 rounded-2xl border-2 transition-all cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--primary)] outline-none ${
                      isSelected
                        ? "border-[var(--primary)] bg-gradient-to-br from-[#EAF8EA]/60 via-white to-white shadow-xs"
                        : "border-[var(--border)] hover:border-[var(--primary)]/50 hover:shadow-xs bg-white"
                    }`}
                  >
                    <div className="space-y-2.5">
                      {/* Top row: Type badge + Default tag + Radio circle */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${getAddressTypeBadgeStyle(
                              addr.type
                            )}`}
                          >
                            {isWork ? (
                              <Briefcase className="h-3 w-3" />
                            ) : (
                              <Home className="h-3 w-3" />
                            )}
                            {addr.type}
                          </span>
                          {addr.isDefault && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                              <Star className="h-2.5 w-2.5 fill-amber-500 text-amber-500" />
                              Default
                            </span>
                          )}
                        </div>

                        <div
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                            isSelected
                              ? "border-[var(--primary)] bg-[var(--primary)] text-white"
                              : "border-zinc-300 group-hover:border-[var(--primary)]/60 bg-white"
                          }`}
                        >
                          {isSelected && <CheckCircle2 className="h-3.5 w-3.5" />}
                        </div>
                      </div>

                      {/* Body */}
                      <div className="space-y-1">
                        <h4 className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
                          {addr.recipientName}
                        </h4>
                        <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                          {addr.addressLine1}
                          {addr.addressLine2 ? `, ${addr.addressLine2}` : ""}
                          {addr.landmark ? `, Near ${addr.landmark}` : ""}
                        </p>
                        <p className="text-[11px] font-medium text-[var(--text-muted)]">
                          {[addr.city, addr.state].filter(Boolean).join(", ")}
                          {addr.pincode ? (
                            <span className="ml-1.5 font-mono font-bold text-[#0c831f]">
                              • {addr.pincode}
                            </span>
                          ) : null}
                        </p>
                      </div>
                    </div>

                    {/* Footer */}
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)] pt-2.5 mt-3 border-t border-[var(--border-light)]">
                      {addr.phone ? (
                        <span className="inline-flex items-center gap-1 font-medium">
                          <Phone className="h-3 w-3 text-[var(--text-muted)]" />
                          {addr.phone}
                        </span>
                      ) : (
                        <span />
                      )}

                      <div className="flex items-center gap-1">
                        {!addr.isDefault && isUuid(addr.id) && (
                          <button
                            type="button"
                            onClick={(e) => handleSetDefault(addr, e)}
                            className="px-2 py-0.5 rounded-lg text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            Set Default
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => handleOpenEdit(addr, e)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary-light)] cursor-pointer"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Add New Address Card inside Grid */}
              <button
                type="button"
                onClick={handleOpenAdd}
                className="flex flex-col items-center justify-center gap-2 p-5 rounded-2xl border-2 border-dashed border-[var(--border)] bg-[var(--surface-secondary)]/40 hover:border-[var(--primary)] hover:bg-[var(--primary-light)]/35 transition-all cursor-pointer min-h-[140px]"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white border border-[var(--border)] text-[var(--primary)] shadow-2xs">
                  <Plus className="h-5 w-5" />
                </div>
                <div className="text-center">
                  <p className="text-xs font-bold text-[var(--text-primary)]">
                    Add New Address
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Auto-fill from GPS or pin on map
                  </p>
                </div>
              </button>
            </div>

            {selectedAddress && isChangingAddress && (
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setIsChangingAddress(false);
                    setAddressSearch("");
                  }}
                  className="text-xs font-semibold text-[var(--primary)] cursor-pointer"
                >
                  Done Selecting
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Customer Name & Phone Number */}
        <div className="pt-3.5 border-t border-[var(--border-light)] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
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
