"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { authService } from "@/lib/auth";
import { QUERY_KEYS } from "@/queries/query-keys";
import { useSetAtom } from "jotai";
import {
  userProfileAtom,
  authSessionAtom,
  persistentCartAtom,
  serverCartSummaryAtom,
} from "@/stores";
import {
  cartService,
  normalizeBackendCartItem,
  readStoredLocalCart,
} from "@/lib/api/cart-service";
import { syncGuestWishlistOnLogin } from "@/lib/wishlist/sync-wishlist";

export function useSendEmailOtpMutation() {
  return useMutation({
    mutationFn: (email: string) => authService.sendEmailOtp(email.trim().toLowerCase()),
  });
}

export function useVerifyEmailOtpMutation() {
  const queryClient = useQueryClient();
  const setUser = useSetAtom(userProfileAtom);
  const setSession = useSetAtom(authSessionAtom);
  const setCartItems = useSetAtom(persistentCartAtom);
  const setServerSummary = useSetAtom(serverCartSummaryAtom);

  return useMutation({
    mutationFn: ({ email, otp }: { email: string; otp: string }) =>
      authService.verifyEmailOtp(email.trim().toLowerCase(), otp.trim()),
    onSuccess: async (data) => {
      setUser(data.user);
      setSession({
        user: data.user,
        token: data.accessToken,
        isAuthenticated: true,
      });

      try {
        const localItems = readStoredLocalCart();
        const mergedSummary = await cartService.mergeGuestCart(
          undefined,
          localItems
        );
        if (mergedSummary) {
          setServerSummary(mergedSummary);
          if (Array.isArray(mergedSummary.active_items)) {
            setCartItems(
              mergedSummary.active_items.map(normalizeBackendCartItem)
            );
          }
          queryClient.setQueryData(
            QUERY_KEYS.CART.DETAIL(data.user?.id),
            mergedSummary
          );
        }
      } catch (err) {
        console.warn("Guest cart merge warning:", err);
      }

      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.CART.ALL });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.USER.PROFILE(data.user?.id) });
      syncGuestWishlistOnLogin().catch((err) => {
        console.warn("Guest wishlist sync warning:", err);
      });
    },
  });
}

export function useLogoutMutation() {
  const queryClient = useQueryClient();
  const setUser = useSetAtom(userProfileAtom);
  const setSession = useSetAtom(authSessionAtom);

  return useMutation({
    mutationFn: () => authService.logout(),
    onSuccess: () => {
      setUser(null);
      setSession({
        user: null,
        token: null,
        isAuthenticated: false,
      });
      queryClient.clear();
    },
  });
}
