/**
 * Route protection and safe redirect helpers.
 */

export function validateNextPath(next?: string | null): string | null {
  if (!next || typeof next !== "string") {
    return null;
  }

  const trimmed = next.trim();

  // Open-redirect safety (Section 6):
  // Must start with a single '/' and not '//' or '/\'
  if (
    trimmed.startsWith("/") &&
    !trimmed.startsWith("//") &&
    !trimmed.startsWith("/\\")
  ) {
    return trimmed;
  }

  return null;
}

export function isPublicPath(path: string): boolean {
  return path === "/" || path === "/login" || path === "/register";
}

export function isAuthOnlyPath(path: string): boolean {
  return path === "/login" || path === "/register";
}

