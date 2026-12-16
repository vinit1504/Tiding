import { SITE_CONFIG } from "@/lib/constants/site-config";
import { getStoredAccessToken } from "@/lib/auth/token-storage";
import { getActiveRequestStoreId, readPersistedSelectedLocation } from "@/lib/location/store-context";

export class ApiError extends Error {
  public status: number;
  public data?: any;
  public isApiError = true;

  constructor(message: string, status: number = 500, data?: any) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

export interface RequestOptions<T = unknown> {
  headers?: Record<string, string>;
  fallbackData?: T;
  cache?: RequestCache;
  next?: NextFetchRequestConfig;
  timeoutMs?: number;
}

class ApiClient {
  private baseUrl: string;
  private refreshPromise: Promise<string | null> | null = null;
  private activeControllers: Set<AbortController> = new Set();

  constructor() {
    this.baseUrl = SITE_CONFIG.apiUrl;
  }

  /**
   * Aborts all pending API requests immediately.
   * Crucial for account switching and logout to prevent old-user data races.
   */
  public abortAll(): void {
    for (const controller of this.activeControllers) {
      try {
        controller.abort();
      } catch {
        // ignore abort errors
      }
    }
    this.activeControllers.clear();
  }

  private getDefaultHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    if (typeof window !== "undefined") {
      try {
        const token = getStoredAccessToken();
        if (token && token !== "token_vinit_default") {
          headers["Authorization"] = `Bearer ${token}`;
        }

        const activeStoreId = getActiveRequestStoreId();
        const persistedLoc = readPersistedSelectedLocation();
        const resolvedHeaderStoreId =
          activeStoreId ||
          (persistedLoc?.isServiceable ? persistedLoc.selectedStoreId || persistedLoc.darkStoreId : null);

        if (resolvedHeaderStoreId) {
          headers["x-store-id"] = resolvedHeaderStoreId;
        }
        if (persistedLoc?.areaId) {
          headers["x-area-id"] = persistedLoc.areaId;
        }
      } catch {
        // ignore JSON parse/storage exceptions
      }
    }

    return headers;
  }

  /**
   * Internal request handler that handles Authorization headers,
   * intercepts 401 Unauthorized, runs refresh token, timeout aborts, and retries the request.
   */
  private async request(
    endpoint: string,
    init: RequestInit,
    customHeaders?: Record<string, string>,
    isRetry = false,
    timeoutMs = 25000
  ): Promise<Response> {
    const defaultHeaders = this.getDefaultHeaders();
    const headers: Record<string, string> = {
      ...defaultHeaders,
      ...(customHeaders || {}),
    };

    const controller = new AbortController();
    this.activeControllers.add(controller);
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    // If caller provided their own signal, listen to it to abort our controller
    if (init.signal) {
      if (init.signal.aborted) {
        controller.abort();
      } else {
        init.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
    }

    try {
      const url =
        endpoint.startsWith("http://") || endpoint.startsWith("https://")
          ? endpoint
          : endpoint.startsWith("/api/")
            ? endpoint
            : `${this.baseUrl}${endpoint}`;

      const res = await fetch(url, {
        ...init,
        headers,
        credentials: "include", // Required for cross-origin cookie authentication
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      // If 401 Unauthorized, attempt token refresh and retry once
      if (res.status === 401 && !isRetry && !endpoint.startsWith("/auth/")) {
        const newAccessToken = await this.refreshToken();
        if (newAccessToken) {
          // Retry the original request with the new access token
          return this.request(
            endpoint,
            init,
            {
              ...(customHeaders || {}),
              Authorization: `Bearer ${newAccessToken}`,
            },
            true,
            timeoutMs
          );
        }
      }

      return res;
    } catch (err: any) {
      clearTimeout(timeoutId);
      if (err.name === "AbortError" || err?.message?.includes("aborted")) {
        throw new ApiError("Request execution timed out or was aborted.", 504);
      }
      throw err;
    } finally {
      this.activeControllers.delete(controller);
    }
  }

  /**
   * Handles concurrency-safe refresh token exchange.
   * If multiple requests trigger 401 simultaneously, they share this single promise.
   */
  private async refreshToken(): Promise<string | null> {
    if (typeof window === "undefined") return null;

    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = (async () => {
      try {
        const { authService } = await import("@/lib/auth/auth-service");
        // Always invoke refreshAccessToken: refresh token can be delivered
        // via httpOnly Cookie or via Header/localStorage.
        const refreshed = await authService.refreshAccessToken();
        if (refreshed?.accessToken) {
          return refreshed.accessToken;
        }

        console.warn("[ApiClient] Refresh token invalid or expired. Session expired.");
        authService.clearAuth();
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("tiding_auth_expired"));
        }
        return null;
      } catch (err) {
        console.warn("[ApiClient] Token refresh notice:", err);
        return null;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  private async extractErrorMessage(res: Response): Promise<string> {
    try {
      const text = await res.text();
      try {
        const json = JSON.parse(text);
        if (json?.error?.details && Array.isArray(json.error.details) && json.error.details.length > 0) {
          const detailsStr = json.error.details
            .map((d: any) => `${d.field ? d.field + ": " : ""}${d.message}`)
            .join(", ");
          return `${json.error.message || "Validation failed"}: ${detailsStr}`;
        }
        return json?.error?.message || json?.message || `HTTP error! status: ${res.status}`;
      } catch {
        if (res.status === 504 || res.status === 408) {
          return "Request execution timed out. The server took too long to respond.";
        }
        return `HTTP error! status: ${res.status}`;
      }
    } catch {
      return `HTTP error! status: ${res.status}`;
    }
  }

  async get<T>(endpoint: string, optionsOrFallback?: RequestOptions<T> | T): Promise<T> {
    const isOptionsObj =
      optionsOrFallback !== null &&
      typeof optionsOrFallback === "object" &&
      ("headers" in (optionsOrFallback as object) ||
        "fallbackData" in (optionsOrFallback as object) ||
        "cache" in (optionsOrFallback as object) ||
        "next" in (optionsOrFallback as object) ||
        "timeoutMs" in (optionsOrFallback as object));

    const options: RequestOptions<T> = isOptionsObj
      ? (optionsOrFallback as RequestOptions<T>)
      : { fallbackData: optionsOrFallback as T };

    try {
      const fetchInit: RequestInit & { next?: NextFetchRequestConfig } = {
        method: "GET",
      };
      if (options.next) {
        fetchInit.next = options.next;
      } else {
        fetchInit.cache = options.cache || "no-store";
      }

      const res = await this.request(
        endpoint,
        fetchInit,
        options.headers,
        false,
        options.timeoutMs
      );

      if (!res.ok) {
        const errorMsg = await this.extractErrorMessage(res);
        throw new ApiError(errorMsg, res.status);
      }
      const json = await res.json();
      return json.data !== undefined ? json.data : json;
    } catch (err) {
      if (options.fallbackData !== undefined) {
        return options.fallbackData;
      }
      throw err;
    }
  }

  async getWithMeta<T>(
    endpoint: string,
    optionsOrFallback?: RequestOptions<T> | T
  ): Promise<{ data: T; meta?: any }> {
    const isOptionsObj =
      optionsOrFallback !== null &&
      typeof optionsOrFallback === "object" &&
      ("headers" in (optionsOrFallback as object) ||
        "fallbackData" in (optionsOrFallback as object) ||
        "cache" in (optionsOrFallback as object) ||
        "next" in (optionsOrFallback as object) ||
        "timeoutMs" in (optionsOrFallback as object));

    const options: RequestOptions<T> = isOptionsObj
      ? (optionsOrFallback as RequestOptions<T>)
      : { fallbackData: optionsOrFallback as T };

    try {
      const fetchInit: RequestInit & { next?: NextFetchRequestConfig } = {
        method: "GET",
      };
      if (options.next) {
        fetchInit.next = options.next;
      } else {
        fetchInit.cache = options.cache || "no-store";
      }

      const res = await this.request(
        endpoint,
        fetchInit,
        options.headers,
        false,
        options.timeoutMs
      );

      if (!res.ok) {
        const errorMsg = await this.extractErrorMessage(res);
        throw new ApiError(errorMsg, res.status);
      }
      const json = await res.json();
      return {
        data: json.data !== undefined ? json.data : json,
        meta: json.meta,
      };
    } catch (err) {
      if (options.fallbackData !== undefined) {
        return { data: options.fallbackData };
      }
      throw err;
    }
  }

  async post<T, B = unknown>(
    endpoint: string,
    body: B,
    optionsOrFallback?: RequestOptions<T> | T
  ): Promise<T> {
    const isOptionsObj =
      optionsOrFallback !== null &&
      typeof optionsOrFallback === "object" &&
      ("headers" in (optionsOrFallback as object) ||
        "fallbackData" in (optionsOrFallback as object) ||
        "timeoutMs" in (optionsOrFallback as object));

    const options: RequestOptions<T> = isOptionsObj
      ? (optionsOrFallback as RequestOptions<T>)
      : { fallbackData: optionsOrFallback as T };

    try {
      const res = await this.request(
        endpoint,
        {
          method: "POST",
          body: JSON.stringify(body),
        },
        options.headers,
        false,
        options.timeoutMs
      );

      if (!res.ok) {
        const errorMsg = await this.extractErrorMessage(res);
        throw new ApiError(errorMsg, res.status);
      }
      const json = await res.json();
      return json.data !== undefined ? json.data : json;
    } catch (err) {
      if (options.fallbackData !== undefined) {
        return options.fallbackData;
      }
      throw err;
    }
  }

  async patch<T, B = unknown>(
    endpoint: string,
    body: B,
    options?: RequestOptions<T>
  ): Promise<T> {
    try {
      const res = await this.request(
        endpoint,
        {
          method: "PATCH",
          body: JSON.stringify(body),
        },
        options?.headers,
        false,
        options?.timeoutMs
      );

      if (!res.ok) {
        const errorMsg = await this.extractErrorMessage(res);
        throw new ApiError(errorMsg, res.status);
      }
      const json = await res.json();
      return json.data !== undefined ? json.data : json;
    } catch (err) {
      if (options?.fallbackData !== undefined) {
        return options.fallbackData;
      }
      throw err;
    }
  }

  async delete<T>(endpoint: string, options?: RequestOptions<T>): Promise<T> {
    try {
      const res = await this.request(
        endpoint,
        {
          method: "DELETE",
        },
        options?.headers,
        false,
        options?.timeoutMs
      );

      if (!res.ok) {
        const errorMsg = await this.extractErrorMessage(res);
        throw new ApiError(errorMsg, res.status);
      }
      const json = await res.json();
      return json.data !== undefined ? json.data : json;
    } catch (err) {
      if (options?.fallbackData !== undefined) {
        return options.fallbackData;
      }
      throw err;
    }
  }
}

export const apiClient = new ApiClient();
