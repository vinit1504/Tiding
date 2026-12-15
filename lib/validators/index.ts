/**
 * Validation helpers & schemas
 */
import { z } from "zod";

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, "");
  return digits.length === 10 || (digits.length === 12 && digits.startsWith("91"));
}

export function isValidPincode(pincode: string): boolean {
  return /^\d{6}$/.test(pincode.trim());
}

export function isValidOtp(otp: string): boolean {
  return /^\d{6}$/.test(otp.trim());
}

export const checkoutContactSchema = z.object({
  recipientName: z
    .string()
    .trim()
    .min(2, "Please enter customer name (at least 2 characters)")
    .max(100, "Customer name is too long"),
  phone: z
    .string()
    .trim()
    .refine(isValidPhone, "Please enter a valid 10-digit mobile number"),
  deliveryInstructions: z
    .string()
    .max(250, "Delivery instructions must be under 250 characters")
    .optional(),
});

export type CheckoutContactInput = z.infer<typeof checkoutContactSchema>;

export const couponCodeSchema = z
  .string()
  .trim()
  .min(2, "Enter a valid coupon code")
  .max(32, "Coupon code is too long")
  .regex(/^[A-Z0-9_-]+$/i, "Coupon code can only contain letters, numbers, - and _");
