export const GUEST_WISHLIST_STORAGE_KEY = "guestWishlist";

function normalizeIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== "string" && typeof entry !== "number") continue;
    const id = String(entry).trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  return result;
}

/**
 * Reads guest wishlist product IDs from localStorage safely (SSR-safe).
 */
export function readGuestWishlist(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(GUEST_WISHLIST_STORAGE_KEY);
    if (!raw) return [];
    return normalizeIds(JSON.parse(raw));
  } catch {
    return [];
  }
}

/**
 * Persists deduplicated guest wishlist product IDs under localStorage key `guestWishlist`.
 */
export function writeGuestWishlist(productIds: string[]): string[] {
  const deduped = normalizeIds(productIds);
  if (typeof window === "undefined") return deduped;
  try {
    localStorage.setItem(GUEST_WISHLIST_STORAGE_KEY, JSON.stringify(deduped));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
  return deduped;
}

export function addToGuestWishlistStorage(productId: string): {
  ids: string[];
  added: boolean;
} {
  const cleanId = String(productId || "").trim();
  const current = readGuestWishlist();
  if (!cleanId || current.includes(cleanId)) {
    return { ids: current, added: false };
  }
  const next = writeGuestWishlist([...current, cleanId]);
  return { ids: next, added: true };
}

export function removeFromGuestWishlistStorage(productId: string): {
  ids: string[];
  removed: boolean;
} {
  const cleanId = String(productId || "").trim();
  const current = readGuestWishlist();
  if (!cleanId || !current.includes(cleanId)) {
    return { ids: current, removed: false };
  }
  const next = writeGuestWishlist(current.filter((id) => id !== cleanId));
  return { ids: next, removed: true };
}

export function clearGuestWishlistStorage(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(GUEST_WISHLIST_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
