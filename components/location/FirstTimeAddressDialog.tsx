"use client";

import React, { useState, useEffect } from "react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import {
  MapPin,
  Navigation,
  Search,
  Sparkles,
  Loader2,
  Zap,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  isAuthDrawerOpenAtom,
  isFirstTimeAddressOpenAtom,
  isLocationModalOpenAtom,
} from "@/stores";
import { useAuth } from "@/hooks/use-auth";
import { useCustomerAddressesQuery } from "@/queries/customer/use-address-queries";
import { AddAddressDialog } from "@/components/checkout/add-address-dialog";
import { toast } from "sonner";

function getPromptSeenKey(userId: string) {
  return `tiding_first_addr_prompt_seen_${userId}`;
}

export function FirstTimeAddressDialog() {
  const [isOpen, setIsOpen] = useAtom(isFirstTimeAddressOpenAtom);
  const isAuthOpen = useAtomValue(isAuthDrawerOpenAtom);
  const isLocationModalOpen = useAtomValue(isLocationModalOpenAtom);
  const setIsLocationModalOpen = useSetAtom(isLocationModalOpenAtom);

  const { isAuthenticated, isMounted, userId } = useAuth();
  const {
    data: savedAddresses,
    isLoading: isLoadingAddresses,
    isFetched,
  } = useCustomerAddressesQuery();

  const [isAddAddressOpen, setIsAddAddressOpen] = useState(false);
  const [detectedCoords, setDetectedCoords] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [isDetectingGps, setIsDetectingGps] = useState(false);

  // Automatically ask first-time logged-in users (with 0 saved addresses) to set a delivery address
  useEffect(() => {
    if (
      !isMounted ||
      !isAuthenticated ||
      !userId ||
      isAuthOpen ||
      isLocationModalOpen ||
      isAddAddressOpen ||
      isLoadingAddresses ||
      !isFetched
    ) {
      return;
    }

    if (Array.isArray(savedAddresses) && savedAddresses.length === 0) {
      try {
        const alreadyDismissed = localStorage.getItem(getPromptSeenKey(userId));
        if (!alreadyDismissed) {
          setIsOpen(true);
        }
      } catch {
        setIsOpen(true);
      }
    }
  }, [
    isMounted,
    isAuthenticated,
    userId,
    isAuthOpen,
    isLocationModalOpen,
    isAddAddressOpen,
    isLoadingAddresses,
    isFetched,
    savedAddresses,
    setIsOpen,
  ]);

  const markPromptSeen = () => {
    if (!userId || typeof window === "undefined") return;
    try {
      localStorage.setItem(getPromptSeenKey(userId), "1");
    } catch {
      // ignore storage errors
    }
  };

  const handleClose = (open: boolean) => {
    if (!open) {
      markPromptSeen();
    }
    setIsOpen(open);
  };

  const handleUseCurrentLocation = () => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      toast.info("GPS unavailable in this browser. Opening map address picker...");
      markPromptSeen();
      setIsOpen(false);
      setDetectedCoords(null);
      setIsAddAddressOpen(true);
      return;
    }

    setIsDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsDetectingGps(false);
        setDetectedCoords({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        markPromptSeen();
        setIsOpen(false);
        setIsAddAddressOpen(true);
        toast.success("Location detected! Auto-filling city, state & pincode...");
      },
      (err) => {
        setIsDetectingGps(false);
        let msg = "Could not detect GPS. You can search or pin on the map.";
        if (err.code === err.PERMISSION_DENIED) {
          msg = "Location permission denied. Pin your address on the map instead.";
        }
        toast.info(msg);
        markPromptSeen();
        setIsOpen(false);
        setDetectedCoords(null);
        setIsAddAddressOpen(true);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const handleOpenManualAddress = () => {
    markPromptSeen();
    setIsOpen(false);
    setDetectedCoords(null);
    setIsAddAddressOpen(true);
  };

  const handleOpenPincodeModal = () => {
    markPromptSeen();
    setIsOpen(false);
    setIsLocationModalOpen(true);
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={handleClose}>
        <DialogContent className="w-[calc(100%-1.5rem)] max-w-md p-0 gap-0 overflow-hidden rounded-3xl border border-[var(--border)] bg-white shadow-2xl">
          {/* Branded Green Hero Header */}
          <div className="relative overflow-hidden bg-gradient-to-br from-[#087838] via-[#0c831f] to-[#18A818] px-6 pt-7 pb-6 text-white">
            <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10 blur-xl" />
            <div className="absolute -left-6 -bottom-10 h-28 w-28 rounded-full bg-[#78D808]/20 blur-xl" />

            <div className="relative flex items-start gap-3.5">
              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-xs border border-white/25 shadow-sm">
                <MapPin className="h-6 w-6 text-white" />
                <span className="absolute -top-1 -right-1 flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#78D808] opacity-75" />
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-[#78D808]" />
                </span>
              </div>

              <div className="space-y-1 pr-5">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-50">
                  <Sparkles className="h-3 w-3" />
                  First-Time Setup
                </span>
                <DialogTitle className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
                  Set your delivery address
                </DialogTitle>
                <DialogDescription className="text-xs text-emerald-50/90 leading-relaxed">
                  Save your doorstep address so we can show live store inventory and express delivery times.
                </DialogDescription>
              </div>
            </div>
          </div>

          {/* Body Actions */}
          <div className="p-6 space-y-3.5">
            {/* Primary Option: Auto-fill using Current Location */}
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={isDetectingGps}
              className="w-full group flex items-center justify-between gap-3 rounded-2xl border-2 border-[var(--primary)] bg-[var(--primary-light)]/55 hover:bg-[var(--primary-light)] p-4 text-left transition-all cursor-pointer disabled:opacity-60"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] text-white shadow-xs">
                  {isDetectingGps ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Navigation className="h-5 w-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[var(--text-primary)]">
                    {isDetectingGps
                      ? "Detecting your location..."
                      : "Use Current Location"}
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    Auto-fills pincode, city, state &amp; area using GPS
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[var(--primary)] transition-transform group-hover:translate-x-0.5" />
            </button>

            {/* Secondary Option: Pin on Map / Manual Entry */}
            <button
              type="button"
              onClick={handleOpenManualAddress}
              disabled={isDetectingGps}
              className="w-full group flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-white hover:border-[var(--primary)]/50 hover:bg-[var(--surface-secondary)] p-4 text-left transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-secondary)] text-[var(--primary)] border border-[var(--border)]">
                  <MapPin className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[var(--text-primary)]">
                    Add Address &amp; Pin on Map
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    Search your society or select your building on the map
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--primary)]" />
            </button>

            {/* Quick Pincode Check */}
            <button
              type="button"
              onClick={handleOpenPincodeModal}
              disabled={isDetectingGps}
              className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--border)] py-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--primary)] hover:border-[var(--primary)]/50 transition-colors cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Or check serviceable stores by pincode</span>
            </button>

            {/* Assurance Footer + Skip */}
            <div className="pt-2 border-t border-[var(--border-light)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1">
                  <Zap className="h-3 w-3 text-[var(--primary)]" />
                  10–15 min delivery
                </span>
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3 w-3 text-[var(--primary)]" />
                  Private &amp; secure
                </span>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => handleClose(false)}
                className="h-8 px-2.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Skip for now
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AddAddressDialog
        open={isAddAddressOpen}
        onOpenChange={(open) => {
          setIsAddAddressOpen(open);
          if (!open) setDetectedCoords(null);
        }}
        initialCoordinates={detectedCoords}
        onAddressSaved={() => {
          markPromptSeen();
          setIsOpen(false);
        }}
      />
    </>
  );
}
