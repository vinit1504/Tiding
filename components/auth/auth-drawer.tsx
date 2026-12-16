"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useAtom, useSetAtom } from "jotai";
import { useQueryClient } from "@tanstack/react-query";
import {
  Mail,
  CheckCircle,
  ArrowRight,
  RefreshCw,
  X,
  ArrowLeft,
  Sparkles,
  Zap,
  Edit2,
  Loader2,
  Lock,
  Clock,
} from "lucide-react";
import { toast } from "sonner";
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
  userProfileAtom,
  authSessionAtom,
  persistentCartAtom,
  serverCartSummaryAtom,
} from "@/stores";
import { QUERY_KEYS } from "@/queries/query-keys";
import { SITE_CONFIG } from "@/lib/constants/site-config";
import { getUserFirstName } from "@/lib/utils";
import { authService } from "@/services/auth-service";
import {
  cartService,
  normalizeBackendCartItem,
  readStoredLocalCart,
} from "@/lib/api/cart-service";
import { addressService } from "@/lib/api/address-service";
import { syncGuestWishlistOnLogin } from "@/lib/wishlist/sync-wishlist";

const EMPTY_OTP = ["", "", "", "", "", ""];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function maskEmail(value: string) {
  const [name = "", domain = ""] = value.split("@");
  if (!domain) return value;
  return `${name.slice(0, 2)}${"•".repeat(Math.max(name.length - 2, 2))}@${domain}`;
}

function DeliveryIllustration() {
  return (
    <svg
      viewBox="0 0 320 195"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-44 w-full max-w-[290px] select-none drop-shadow-sm"
      aria-hidden="true"
    >
      <ellipse cx="160" cy="180" rx="122" ry="11" fill="#DFC8B4" fillOpacity="0.55" />

      {/* Sparkle & speed accents */}
      <path d="M54 92L67 79L63 95L75 89L60 107" fill="#FFFFFF" fillOpacity="0.95" />
      <path d="M108 58L114 40L121 58L133 48L123 66" fill="#FFFFFF" fillOpacity="0.9" />
      <circle cx="90" cy="72" r="3.5" fill="#18A818" fillOpacity="0.5" />
      <circle cx="260" cy="60" r="3.5" fill="#F59E0B" fillOpacity="0.7" />

      {/* Delivery arm passing grocery bag */}
      <path
        d="M-4 132C22 130 48 126 70 116C77 113 84 116 88 121C91 125 89 132 83 135C63 145 36 154 -4 160V132Z"
        fill="#D98B5F"
      />
      <path d="M68 117C76 113 85 115 90 122L77 130L68 117Z" fill="#C6764B" />

      {/* Groceries peeking out of bag */}
      <path
        d="M84 108C76 90 86 74 99 82C102 70 118 72 118 88C128 82 137 94 127 108H84Z"
        fill="#18A818"
      />
      <path d="M98 106C96 93 102 84 108 80" stroke="#0C831F" strokeWidth="2.5" strokeLinecap="round" />

      <rect
        x="114"
        y="74"
        width="20"
        height="46"
        rx="10"
        transform="rotate(14 114 74)"
        fill="#F4A261"
      />
      <path d="M118 88L126 91M115 99L123 102" stroke="#E07A38" strokeWidth="2" strokeLinecap="round" />

      <rect x="130" y="82" width="24" height="36" rx="4" fill="#FFFFFF" />
      <rect x="130" y="93" width="24" height="12" fill="#EAF8EA" />
      <circle cx="142" cy="99" r="3" fill="#0C831F" />

      <circle cx="157" cy="104" r="10" fill="#EF4444" />
      <path d="M157 94C158 90 161 88 164 88" stroke="#0C831F" strokeWidth="2" strokeLinecap="round" />

      {/* Kraft grocery bag */}
      <path d="M72 110H166L172 180H66L72 110Z" fill="#C98A5B" />
      <path d="M150 110H166L172 180H154L150 110Z" fill="#B57647" />
      <path d="M96 110C96 93 124 93 124 110" stroke="#7C4A27" strokeWidth="4" strokeLinecap="round" />
      <path d="M116 110C116 93 144 93 144 110" stroke="#5E351A" strokeWidth="4" strokeLinecap="round" />

      <rect x="88" y="134" width="56" height="24" rx="6" fill="#0C831F" />
      <text
        x="116"
        y="150"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="11"
        fontWeight="700"
        fontFamily="system-ui, sans-serif"
      >
        tiding
      </text>

      {/* Happy shopper */}
      <circle cx="222" cy="102" r="30" fill="#1E293B" />
      <circle cx="248" cy="124" r="14" fill="#1E293B" />
      <path
        d="M174 180C176 148 196 136 222 136C248 136 268 148 272 180H174Z"
        fill="#18A818"
      />
      <path d="M196 142C204 150 240 150 248 142" stroke="#0C831F" strokeWidth="3" strokeLinecap="round" />
      <rect x="215" y="122" width="14" height="16" rx="6" fill="#F1B594" />
      <circle cx="222" cy="104" r="21" fill="#F6C2A3" />
      <path
        d="M201 100C203 84 218 80 232 84C240 87 243 94 243 100C234 93 214 93 201 100Z"
        fill="#1E293B"
      />
      <circle cx="213" cy="104" r="2.2" fill="#1E293B" />
      <circle cx="229" cy="104" r="2.2" fill="#1E293B" />
      <circle cx="208" cy="110" r="3.5" fill="#FB7185" fillOpacity="0.4" />
      <circle cx="234" cy="110" r="3.5" fill="#FB7185" fillOpacity="0.4" />
      <path d="M216 113C219 117 224 117 227 113" stroke="#7C2D12" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M198 102C198 82 246 82 246 102" stroke="#0C831F" strokeWidth="4.5" strokeLinecap="round" />
      <rect x="193" y="96" width="9" height="16" rx="4.5" fill="#0C831F" />
      <rect x="242" y="96" width="9" height="16" rx="4.5" fill="#0C831F" />
      <circle cx="170" cy="142" r="8" fill="#F6C2A3" />
    </svg>
  );
}

export function AuthDrawer() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useAtom(isAuthDrawerOpenAtom);
  const [user, setUser] = useAtom(userProfileAtom);
  const setSession = useSetAtom(authSessionAtom);
  const [cartItems, setCartItems] = useAtom(persistentCartAtom);
  const setServerSummary = useSetAtom(serverCartSummaryAtom);
  const setIsFirstTimeAddressOpen = useSetAtom(isFirstTimeAddressOpenAtom);

  const [step, setStep] = useState<"input" | "otp">("input");
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [otpDigits, setOtpDigits] = useState<string[]>(EMPTY_OTP);
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [hasError, setHasError] = useState(false);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const isVerifyingRef = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    if (!isOpen) {
      setStep("input");
      setOtpDigits(EMPTY_OTP);
      setEmailError("");
      setIsLoading(false);
      setHasError(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (step !== "otp") return;
    const timer = setTimeout(() => inputRefs.current[0]?.focus(), 150);
    return () => clearTimeout(timer);
  }, [step]);

  const navigateAndClose = (path: string) => {
    setIsOpen(false);
    router.push(path);
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleanEmail = email.trim().toLowerCase();

    if (!EMAIL_REGEX.test(cleanEmail)) {
      const msg = "Please enter a valid email address";
      setEmailError(msg);
      toast.error(msg);
      return;
    }

    setEmailError("");
    setIsLoading(true);
    try {
      const data = await authService.sendEmailOtp(cleanEmail);
      setEmail(cleanEmail);
      setStep("otp");
      setCooldown(60);
      setOtpDigits(EMPTY_OTP);
      toast.success(data?.message || `Verification code sent to ${cleanEmail}`);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to send verification code. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (cooldown > 0 || isResending) return;
    setIsResending(true);
    try {
      await authService.sendEmailOtp(email.trim().toLowerCase());
      setCooldown(60);
      setOtpDigits(EMPTY_OTP);
      setHasError(false);
      inputRefs.current[0]?.focus();
      toast.success("New verification code sent!");
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Could not resend OTP. Please try again shortly."
      );
    } finally {
      setIsResending(false);
    }
  };

  const executeVerifyOtp = async (codeToVerify?: string) => {
    if (isVerifyingRef.current) return;
    const cleanOtp = (codeToVerify || otpDigits.join("")).trim();

    if (cleanOtp.length !== 6) {
      toast.error("Please enter the complete 6-digit verification code");
      return;
    }

    isVerifyingRef.current = true;
    setIsLoading(true);
    setHasError(false);

    try {
      const cleanEmail = email.trim().toLowerCase();
      const { accessToken, user: newUser } = await authService.verifyEmailOtp(cleanEmail, cleanOtp);

      setUser(newUser);
      setSession({
        user: newUser,
        token: accessToken,
        isAuthenticated: true,
      });

      const localCartSnapshot =
        cartItems.length > 0 ? cartItems : readStoredLocalCart();

      // Await guest cart merge/sync BEFORE redirecting to checkout or cart
      try {
        const mergedSummary = await cartService.mergeGuestCart(
          undefined,
          localCartSnapshot
        );
        if (mergedSummary) {
          setServerSummary(mergedSummary);
          if (Array.isArray(mergedSummary.active_items)) {
            setCartItems(
              mergedSummary.active_items.map(normalizeBackendCartItem)
            );
          }
          queryClient.setQueryData(
            QUERY_KEYS.CART.DETAIL(newUser?.id),
            mergedSummary
          );
        }
        await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.CART.ALL });
      } catch (err) {
        console.warn("Guest cart merge warning:", err);
        if (localCartSnapshot.length > 0) {
          toast.warning(
            "Signed in, but could not sync all guest cart items. Please review your cart."
          );
        }
      }

      syncGuestWishlistOnLogin().catch((err) => {
        console.warn("Guest wishlist sync warning:", err);
      });

      // Check if this user has any saved delivery address; if none, prompt first-time address setup
      try {
        const userAddresses = await addressService.listAddresses();
        queryClient.setQueryData(
          QUERY_KEYS.USER.ADDRESSES(newUser?.id),
          userAddresses
        );
        if (!userAddresses || userAddresses.length === 0) {
          setIsFirstTimeAddressOpen(true);
        }
      } catch {
        // Non-blocking
      }

      setIsOpen(false);
      setStep("input");
      setOtpDigits(EMPTY_OTP);
      setEmail("");
      setEmailError("");
      toast.success(`Welcome back, ${getUserFirstName(newUser)}!`);

      const redirectPath = sessionStorage.getItem("tiding_auth_redirect");
      if (redirectPath) {
        sessionStorage.removeItem("tiding_auth_redirect");
        router.push(redirectPath);
      }
    } catch (err: unknown) {
      setHasError(true);
      setOtpDigits(EMPTY_OTP);
      setTimeout(() => inputRefs.current[0]?.focus(), 50);
      setTimeout(() => setHasError(false), 600);
      toast.error(err instanceof Error ? err.message : "Invalid or expired verification code");
    } finally {
      isVerifyingRef.current = false;
      setIsLoading(false);
    }
  };

  const applyOtpPaste = (raw: string) => {
    const pasted = raw.replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    const updated = Array.from({ length: 6 }, (_, i) => pasted[i] || "");
    setOtpDigits(updated);
    if (pasted.length === 6) {
      executeVerifyOtp(pasted);
    } else {
      inputRefs.current[pasted.length]?.focus();
    }
  };

  const handleOtpChange = (index: number, val: string) => {
    const cleaned = val.replace(/\D/g, "");
    if (cleaned.length > 1) {
      applyOtpPaste(cleaned);
      return;
    }

    const updated = [...otpDigits];
    updated[index] = cleaned.slice(-1);
    setOtpDigits(updated);

    if (updated[index] && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }

    const fullCode = updated.join("");
    if (fullCode.length === 6 && !updated.includes("")) {
      executeVerifyOtp(fullCode);
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      const updated = [...otpDigits];
      if (!updated[index] && index > 0) {
        updated[index - 1] = "";
        setOtpDigits(updated);
        inputRefs.current[index - 1]?.focus();
      } else {
        updated[index] = "";
        setOtpDigits(updated);
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  if (user) return null;

  const isEmailValid = EMAIL_REGEX.test(email.trim());

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent
        hideCloseButton
        className="w-[94vw] max-w-[740px] gap-0 overflow-hidden rounded-[28px] border border-white/60 bg-gradient-to-br from-[#FDE9D7] via-[#FFF5EC] to-[#E7F8EA] p-0 shadow-[0_24px_70px_-12px_rgba(16,37,26,0.35)] sm:p-4"
      >
        <style>{`
          @keyframes tiding-shake {
            0%,100% { transform: translateX(0); }
            20% { transform: translateX(-6px); }
            40% { transform: translateX(6px); }
            60% { transform: translateX(-4px); }
            80% { transform: translateX(4px); }
          }
          @keyframes tiding-step-in {
            from { opacity: 0; transform: translateY(6px); }
            to { opacity: 1; transform: translateY(0); }
          }
          .tiding-shake { animation: tiding-shake 0.45s ease-in-out; }
          .tiding-step { animation: tiding-step-in 0.24s ease-out; }
          @media (prefers-reduced-motion: reduce) {
            .tiding-shake, .tiding-step { animation: none; }
          }
        `}</style>

        <DialogTitle className="sr-only">
          {step === "otp" ? "Verify OTP" : "Login to Tiding"}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Sign in to Tiding using your email address and one-time verification code
        </DialogDescription>

        {/* Soft ambient glow inside modal background */}
        <div className="pointer-events-none absolute -left-12 -top-12 h-44 w-44 rounded-full bg-amber-300/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-12 left-1/3 h-40 w-40 rounded-full bg-[#18A818]/15 blur-3xl" />

        <div className="relative grid grid-cols-1 items-stretch sm:grid-cols-[1fr_1.15fr]">
          {/* ================= LEFT PROMO PANEL ================= */}
          <div className="hidden flex-col justify-between px-5 pb-0 pt-5 sm:flex">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <Image
                  src={SITE_CONFIG.logoUrl}
                  alt={SITE_CONFIG.name}
                  width={108}
                  height={40}
                  style={{ width: "auto", height: "auto" }}
                  className="h-9 w-auto object-contain"
                />

              </div>

              <div className="space-y-2">
                <h2 className="text-[28px] font-extrabold leading-[1.15] tracking-tight text-[#10251A]">
                  Everything
                  <br />
                  Delivered in
                  <br />
                  <span className="bg-gradient-to-r from-[#0c831f] to-[#18A818] bg-clip-text text-transparent">
                    minutes
                  </span>
                </h2>
                <p className="max-w-[230px] text-xs font-medium leading-relaxed text-[#4E6356]">
                  Fresh veggies, dairy &amp; daily essentials right to your door.
                </p>
              </div>
            </div>

            <div className="-mx-2 mt-3 flex items-end justify-center">
              <DeliveryIllustration />
            </div>
          </div>

          {/* ================= RIGHT WHITE LOGIN CARD ================= */}
          <div className="relative flex flex-col justify-between rounded-[22px] bg-white px-6 pb-6 pt-5 shadow-[0_10px_35px_-10px_rgba(16,37,26,0.12)] ring-1 ring-black/[0.04] sm:px-7 sm:py-7">
            {/* Top controls */}
            <div className="flex items-center justify-between gap-2">
              {step === "otp" ? (
                <button
                  type="button"
                  onClick={() => {
                    setStep("input");
                    setOtpDigits(EMPTY_OTP);
                  }}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition-all hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 active:scale-95"
                  aria-label="Back to email input"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              ) : (
                <div className="flex items-center sm:hidden">
                  <Image
                    src={SITE_CONFIG.logoUrl}
                    alt={SITE_CONFIG.name}
                    width={92}
                    height={36}
                    style={{ width: "auto", height: "auto" }}
                    className="h-8 w-auto object-contain"
                  />
                </div>
              )}

              <span className="hidden rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-[#0c831f] sm:inline-flex">
                {step === "input" ? "Quick Sign In" : "OTP Verification"}
              </span>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="ml-auto flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition-all hover:border-slate-300 hover:bg-slate-100 hover:text-slate-800 active:scale-95"
                aria-label="Close login modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {step === "input" ? (
              /* ---------------------- EMAIL INPUT STEP ---------------------- */
              <div className="tiding-step mt-4 flex flex-1 flex-col justify-between space-y-6">
                <div className="space-y-5">
                  <div className="space-y-1.5 text-center">
                    <h3 className="text-[22px] font-extrabold leading-snug tracking-tight text-slate-900">
                      Groceries delivered in{" "}
                      <span className="text-[#0c831f]">minutes</span>
                    </h3>
                    <p className="text-xs text-slate-500">
                      Enter your email to get a 6-digit login code
                    </p>
                  </div>

                  <form onSubmit={handleSendOtp} className="space-y-3.5" noValidate>
                    <div className="space-y-1.5">
                      <label htmlFor="tiding-login-email" className="sr-only">
                        Enter Email Address
                      </label>
                      <div
                        className={`group flex h-12 items-center overflow-hidden rounded-xl border bg-slate-50/50 transition-all ${emailError
                            ? "border-rose-400 bg-rose-50/30 ring-4 ring-rose-500/10"
                            : "border-slate-200 hover:border-slate-300 focus-within:border-[#0c831f] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#0c831f]/10"
                          }`}
                      >
                        <div className="flex h-full shrink-0 items-center gap-1.5 border-r border-slate-200/80 bg-white/80 px-3.5 text-slate-700">
                          <Mail className="h-4 w-4 text-[#0c831f]" />
                          <span className="text-xs font-semibold">Email</span>
                        </div>

                        <input
                          id="tiding-login-email"
                          type="email"
                          inputMode="email"
                          autoComplete="email"
                          placeholder="Enter Email Address"
                          value={email}
                          onChange={(e) => {
                            const next = e.target.value.replace(/\s+/g, "").toLowerCase();
                            setEmail(next);
                            if (emailError && (!next || EMAIL_REGEX.test(next))) {
                              setEmailError("");
                            }
                          }}
                          onBlur={() => {
                            const trimmed = email.trim().toLowerCase();
                            setEmail(trimmed);
                            if (trimmed && !EMAIL_REGEX.test(trimmed)) {
                              setEmailError("Please enter a valid email address");
                            }
                          }}
                          className="h-full min-w-0 flex-1 bg-transparent px-3.5 text-sm font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:outline-none"
                          autoFocus
                          required
                        />

                        {email && (
                          <button
                            type="button"
                            onClick={() => {
                              setEmail("");
                              setEmailError("");
                            }}
                            className="mr-2.5 flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700"
                            aria-label="Clear email"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      {emailError && (
                        <p className="px-1 text-[11px] font-medium text-rose-600">
                          {emailError}
                        </p>
                      )}
                    </div>

                    <Button
                      type="submit"
                      disabled={isLoading || !isEmailValid}
                      className={`group h-11 w-full cursor-pointer rounded-xl text-sm font-semibold transition-all active:scale-[0.99] ${isEmailValid
                          ? "bg-gradient-to-r from-[#0c831f] to-[#15992a] text-white shadow-lg shadow-[#0c831f]/25 hover:from-[#0a6f1a] hover:to-[#0c831f]"
                          : "bg-slate-200/90 text-slate-500 shadow-none hover:bg-slate-200/90 disabled:opacity-100"
                        }`}
                    >
                      {isLoading ? (
                        <span className="flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Sending OTP...
                        </span>
                      ) : (
                        <span className="flex items-center gap-1.5">
                          Continue
                          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      )}
                    </Button>
                  </form>

                  <p className="text-center text-[11px] leading-relaxed text-slate-500">
                    By continuing, you agree to our
                    <br />
                    <button
                      type="button"
                      onClick={() => navigateAndClose("/terms")}
                      className="cursor-pointer font-semibold text-[#0c831f] hover:underline"
                    >
                      Terms of Use
                    </button>{" "}
                    &amp;{" "}
                    <button
                      type="button"
                      onClick={() => navigateAndClose("/privacy-policy")}
                      className="cursor-pointer font-semibold text-[#0c831f] hover:underline"
                    >
                      Privacy Policy
                    </button>
                  </p>
                </div>

                {/* Bottom benefits card */}
                <div className="rounded-2xl border border-emerald-100/90 bg-gradient-to-r from-[#F2FBF3] to-[#F8FCF6] px-4 py-3 text-center">
                  <p className="text-[11px] font-medium text-slate-600">
                    Order faster &amp; easier every time with Tiding
                  </p>
                  <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-800 shadow-2xs ring-1 ring-emerald-900/5">
                      <Zap className="h-3 w-3 text-[#0c831f]" />
                      10-min delivery
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-800 shadow-2xs ring-1 ring-emerald-900/5">
                      <Sparkles className="h-3 w-3 text-amber-500" />
                      ₹100 welcome bonus
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              /* ---------------------- OTP VERIFICATION STEP ---------------------- */
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  executeVerifyOtp();
                }}
                className="tiding-step mt-4 flex flex-1 flex-col justify-between space-y-5"
              >
                <div className="space-y-4">
                  <div className="text-center">
                    <h3 className="text-xl font-extrabold tracking-tight text-slate-900">
                      Enter verification <span className="text-[#0c831f]">code</span>
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      We sent a 6-digit OTP to your email
                    </p>
                  </div>

                  {/* Masked email pill */}
                  <div className="flex items-center justify-between rounded-xl border border-slate-200/90 bg-slate-50/80 px-3.5 py-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0c831f]/10 text-[#0c831f]">
                        <Mail className="h-4 w-4" />
                      </div>
                      <p className="truncate text-xs font-semibold text-slate-800">
                        {maskEmail(email.trim().toLowerCase())}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setStep("input");
                        setOtpDigits(EMPTY_OTP);
                      }}
                      className="ml-2 inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#0c831f] transition-colors hover:bg-[#0c831f]/10"
                    >
                      <Edit2 className="h-3 w-3" />
                      <span>Change</span>
                    </button>
                  </div>

                  {/* 6-digit OTP inputs */}
                  <div className="space-y-2.5">
                    <div
                      className={`flex items-center justify-between gap-1.5 sm:gap-2 ${hasError ? "tiding-shake" : ""
                        }`}
                    >
                      {otpDigits.map((digit, index) => (
                        <input
                          key={index}
                          ref={(el) => {
                            inputRefs.current[index] = el;
                          }}
                          type="text"
                          inputMode="numeric"
                          autoComplete={index === 0 ? "one-time-code" : "off"}
                          pattern="[0-9]*"
                          maxLength={1}
                          value={digit}
                          onChange={(e) => handleOtpChange(index, e.target.value)}
                          onKeyDown={(e) => handleOtpKeyDown(index, e)}
                          onPaste={(e) => {
                            e.preventDefault();
                            applyOtpPaste(e.clipboardData.getData("text"));
                          }}
                          className={`h-12 w-full max-w-[48px] select-none rounded-xl border text-center text-lg font-bold tabular-nums outline-none transition-all duration-150 ${hasError
                              ? "border-rose-400 bg-rose-50 text-rose-600"
                              : digit
                                ? "border-[#0c831f] bg-[#0c831f]/[0.06] text-slate-900 ring-2 ring-[#0c831f]/15"
                                : "border-slate-200 bg-slate-50/70 text-slate-900 hover:border-slate-300 focus:border-[#0c831f] focus:bg-white focus:ring-2 focus:ring-[#0c831f]/15"
                            }`}
                          disabled={isLoading}
                          aria-label={`Digit ${index + 1}`}
                        />
                      ))}
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] text-slate-500">
                        Didn&apos;t receive the code?
                      </span>
                      {cooldown > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium tabular-nums text-slate-600">
                          <Clock className="h-3 w-3 text-[#0c831f]" />
                          Resend in {cooldown}s
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={handleResendOtp}
                          disabled={isResending || isLoading}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-[#0c831f] transition-colors hover:bg-[#0c831f]/10 disabled:opacity-50"
                        >
                          <RefreshCw className={`h-3 w-3 ${isResending ? "animate-spin" : ""}`} />
                          <span>Resend code</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <Button
                    type="submit"
                    disabled={otpDigits.join("").length !== 6 || isLoading}
                    className="h-11 w-full cursor-pointer rounded-xl bg-gradient-to-r from-[#0c831f] to-[#15992a] text-sm font-semibold text-white shadow-lg shadow-[#0c831f]/25 transition-all hover:from-[#0a6f1a] hover:to-[#0c831f] active:scale-[0.99] disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-500 disabled:opacity-100 disabled:shadow-none"
                  >
                    {isLoading ? (
                      <span className="flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Verifying...
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        Verify &amp; Continue
                        <CheckCircle className="h-4 w-4" />
                      </span>
                    )}
                  </Button>

                  <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
                    <Lock className="h-3 w-3 text-[#0c831f]" />
                    <span>Code valid for 5 minutes • 256-bit SSL secured</span>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
