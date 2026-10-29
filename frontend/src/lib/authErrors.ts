import axios from "axios";
import { getErrorMessage } from "./errors";

export interface ParsedAuthError {
  formError: string;
  fieldErrors?: Record<string, string>;
  retryAfterSeconds?: number;
}

/**
 * Maps authentication errors into user-facing messages, field errors, and retry countdowns
 * according to ExposeIt UI Plan Section 8.2:
 * - 401: "Incorrect username or password"
 * - 409: server message or "Username or email is already taken."
 * - 429: "Too many attempts. Try again in N seconds." with live countdown from Retry-After
 * - field errors: mapped from backend errors map
 * - network error: "Can't reach the server. Check your connection."
 */
export function parseAuthError(err: unknown, mode: "login" | "register" = "login"): ParsedAuthError {
  if (axios.isAxiosError(err)) {
    if (!err.response) {
      return {
        formError: "Can't reach the server. Check your connection.",
      };
    }

    const status = err.response.status;

    // 401 Unauthorized
    if (status === 401) {
      return {
        formError: "Incorrect username or password",
      };
    }

    // 409 Conflict
    if (status === 409) {
      return {
        formError: err.response.data?.message || "Username or email is already taken.",
      };
    }

    // 429 Rate Limited
    if (status === 429) {
      const retryHeader =
        err.response.headers?.["retry-after"] ?? err.response.headers?.["Retry-After"];
      const parsedSeconds = retryHeader ? parseInt(String(retryHeader), 10) : 60;
      const seconds = isNaN(parsedSeconds) || parsedSeconds <= 0 ? 60 : parsedSeconds;
      return {
        formError: `Too many attempts. Try again in ${seconds} seconds.`,
        retryAfterSeconds: seconds,
      };
    }

    // 400 Field Validation Errors
    if (status === 400 && err.response.data?.errors) {
      const backendErrors = err.response.data.errors as Record<string, string>;
      return {
        formError:
          err.response.data?.message ||
          (mode === "login" ? "Invalid submission" : "Please fix the errors below."),
        fieldErrors: backendErrors,
      };
    }

    return {
      formError: getErrorMessage(err),
    };
  }

  if (err instanceof Error && (err.message === "Network Error" || err.message.includes("Network"))) {
    return {
      formError: "Can't reach the server. Check your connection.",
    };
  }

  return {
    formError: "Can't reach the server. Check your connection.",
  };
}

