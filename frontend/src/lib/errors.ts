import axios from "axios";

interface ErrorResponsePayload {
  message?: string;
  error?: string;
  errors?: Record<string, string | string[]>;
}

/**
 * Extracts a user-friendly error message from any caught error,
 * specially handling Axios responses, validation errors, rate limits, and network errors.
 */
export function getErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    // 429 Too Many Requests
    if (err.response?.status === 429) {
      return "Too many requests, slow down";
    }

    // Network error (no response received or network code)
    if (
      err.code === "ERR_NETWORK" ||
      err.message === "Network Error" ||
      (err.request && !err.response)
    ) {
      return "Can't reach server";
    }

    const data = err.response?.data;

    // String body
    if (typeof data === "string" && data.trim()) {
      return data;
    }

    // Object body
    if (typeof data === "object" && data !== null) {
      const payload = data as ErrorResponsePayload;

      // Handle { errors: { field: msg } }
      if (payload.errors && typeof payload.errors === "object") {
        const errorEntries = Object.entries(payload.errors);
        if (errorEntries.length > 0) {
          const messages = errorEntries
            .map(([field, msg]) => {
              if (Array.isArray(msg)) {
                return `${field}: ${msg.join(", ")}`;
              }
              return `${field}: ${msg}`;
            })
            .filter(Boolean);
          if (messages.length > 0) {
            return messages.join(", ");
          }
        }
      }

      // Handle { message: "..." }
      if (typeof payload.message === "string" && payload.message.trim()) {
        return payload.message;
      }

      // Handle { error: "..." }
      if (typeof payload.error === "string" && payload.error.trim()) {
        return payload.error;
      }
    }

    // Fallback from axios message
    if (err.message && err.message.trim()) {
      return err.message;
    }
  }

  if (err instanceof Error) {
    if (err.message === "Network Error") {
      return "Can't reach server";
    }
    if (err.message && err.message.trim()) {
      return err.message;
    }
  }

  if (typeof err === "string" && err.trim()) {
    return err;
  }

  return "An unexpected error occurred. Please try again.";
}
