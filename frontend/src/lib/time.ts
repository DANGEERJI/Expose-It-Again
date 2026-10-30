const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

export function timeAgo(input: string | Date | number | null | undefined): string {
  if (!input) return "";

  const date = typeof input === "object" ? input : new Date(input);
  const now = new Date();
  const diffInSeconds = Math.floor((date.getTime() - now.getTime()) / 1000);

  // If within the last 45 seconds or slightly in the future (clock skew)
  if (Math.abs(diffInSeconds) < 45) {
    return "just now";
  }

  const absDiff = Math.abs(diffInSeconds);

  if (absDiff < 3600) {
    const minutes = Math.round(diffInSeconds / 60);
    return rtf.format(minutes, "minute");
  }

  if (absDiff < 86400) {
    const hours = Math.round(diffInSeconds / 3600);
    return rtf.format(hours, "hour");
  }

  if (absDiff < 2592000) {
    const days = Math.round(diffInSeconds / 86400);
    return rtf.format(days, "day");
  }

  if (absDiff < 31536000) {
    const months = Math.round(diffInSeconds / 2592000);
    return rtf.format(months, "month");
  }

  const years = Math.round(diffInSeconds / 31536000);
  return rtf.format(years, "year");
}

export function formatDateTime(input: string | Date | number | null | undefined): string {
  if (!input) return "";
  const date = typeof input === "object" ? input : new Date(input);
  if (isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatMonthYear(input: string | Date | number | null | undefined): string {
  if (!input) return "";
  const date = typeof input === "object" ? input : new Date(input);
  if (isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(date);
}

