export interface AvatarColor {
  bg: string;
  fg: string;
}

export const AVATAR_PALETTE: readonly AvatarColor[] = [
  { bg: "#C2410C", fg: "#FFFFFF" }, // Deep Ember Orange
  { bg: "#047857", fg: "#FFFFFF" }, // Emerald
  { bg: "#1D4ED8", fg: "#FFFFFF" }, // Blue
  { bg: "#6D28D9", fg: "#FFFFFF" }, // Purple
  { bg: "#0F766E", fg: "#FFFFFF" }, // Teal
  { bg: "#BE123C", fg: "#FFFFFF" }, // Rose
  { bg: "#D97706", fg: "#0B0D10" }, // Amber (dark text for AA)
  { bg: "#4338CA", fg: "#FFFFFF" }, // Indigo
] as const;

export function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0; // Convert to 32bit integer
  }
  return Math.abs(hash);
}

export function getAvatarColors(username: string): AvatarColor {
  if (!username || username.trim().length === 0) {
    return AVATAR_PALETTE[0];
  }
  const clean = username.trim().toLowerCase();
  const index = hashString(clean) % AVATAR_PALETTE.length;
  return AVATAR_PALETTE[index];
}

export function getAvatarInitial(username: string): string {
  if (!username || username.trim().length === 0) {
    return "?";
  }
  return username.trim().charAt(0).toUpperCase();
}

