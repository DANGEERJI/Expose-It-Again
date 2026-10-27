import axios, {
  AxiosError,
  AxiosInstance,
  AxiosRequestConfig,
  InternalAxiosRequestConfig,
} from "axios";

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

// Auth endpoints where a 401 means "bad credentials / no session",
// NOT "access token expired". Never try to refresh for these.
const SKIP_REFRESH_PATHS = [
  "/auth/login",
  "/auth/register",
  "/auth/refresh",
  "/auth/logout",
];

// Pages where we must not redirect again (avoids reload loops / lost errors).
const AUTH_PAGES = ["/login", "/register"];

const isSkipRefreshUrl = (url?: string): boolean =>
  !!url && SKIP_REFRESH_PATHS.some((path) => url.includes(path));

const api: AxiosInstance = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api",
  withCredentials: true, // required: access_token / refresh_token are httpOnly cookies
});

// --- Auth failure handler ---------------------------------------------------
// Single exit point when the session can't be recovered. Exported so tests
// can mock/spy on it instead of poking at window.location.

export const onAuthFailure = async (): Promise<void> => {
  // Best-effort: clear stale cookies so middleware doesn't bounce
  // /login -> /dashboard in a loop. /auth/logout is in SKIP_REFRESH_PATHS,
  // so a 401 here can't trigger another refresh.
  try {
    await api.post("/auth/logout");
  } catch {
    // ignore — we're logging out anyway
  }

  if (typeof window === "undefined") return;

  const { pathname } = window.location;
  const alreadyOnAuthPage = AUTH_PAGES.some(
    (page) => pathname === page || pathname.startsWith(`${page}/`)
  );
  if (!alreadyOnAuthPage) {
    window.location.href = "/login";
  }
};

// --- Refresh queueing state -------------------------------------------------
// Prevents multiple parallel /auth/refresh calls when several requests
// fail at the same time because the access token just expired.

let isRefreshing = false;
let failedQueue: {
  resolve: (value?: unknown) => void;
  reject: (reason?: unknown) => void;
}[] = [];

const processQueue = (error: unknown | null) => {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error);
    else resolve();
  });
  failedQueue = [];
};

// --- Response interceptor ---------------------------------------------------

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;

    if (!originalRequest) {
      return Promise.reject(error);
    }

    const status = error.response?.status;
    // Only intercept 401 (Unauthorized). 403 means the user is authenticated
    // but lacks permission — that's a real error, not an expired token.
    const isAuthError = status === 401;

    if (
      !isAuthError ||
      originalRequest._retry ||
      isSkipRefreshUrl(originalRequest.url)
    ) {
      // Untouched: login/register/logout/refresh errors reach the caller as-is
      return Promise.reject(error);
    }

    if (isRefreshing) {
      // A refresh is already in flight — queue this request until it resolves
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      })
        .then(() => api(originalRequest))
        .catch((err) => Promise.reject(err));
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      await api.post("/auth/refresh");
      processQueue(null);
      return api(originalRequest);
    } catch (refreshError) {
      processQueue(refreshError);
      await onAuthFailure();
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  }
);

export default api;
export type { AxiosRequestConfig };
