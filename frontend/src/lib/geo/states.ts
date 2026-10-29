export interface IndianStateMeta {
  code: string;
  name: string;
}

export const INDIAN_STATES: readonly IndianStateMeta[] = [
  { code: "IN-AN", name: "Andaman and Nicobar Islands" },
  { code: "IN-AP", name: "Andhra Pradesh" },
  { code: "IN-AR", name: "Arunachal Pradesh" },
  { code: "IN-AS", name: "Assam" },
  { code: "IN-BR", name: "Bihar" },
  { code: "IN-CH", name: "Chandigarh" },
  { code: "IN-CT", name: "Chhattisgarh" },
  { code: "IN-DH", name: "Dadra and Nagar Haveli and Daman and Diu" },
  { code: "IN-DL", name: "Delhi" },
  { code: "IN-GA", name: "Goa" },
  { code: "IN-GJ", name: "Gujarat" },
  { code: "IN-HP", name: "Himachal Pradesh" },
  { code: "IN-HR", name: "Haryana" },
  { code: "IN-JH", name: "Jharkhand" },
  { code: "IN-JK", name: "Jammu and Kashmir" },
  { code: "IN-KA", name: "Karnataka" },
  { code: "IN-KL", name: "Kerala" },
  { code: "IN-LA", name: "Ladakh" },
  { code: "IN-LD", name: "Lakshadweep" },
  { code: "IN-MP", name: "Madhya Pradesh" },
  { code: "IN-MH", name: "Maharashtra" },
  { code: "IN-ML", name: "Meghalaya" },
  { code: "IN-MN", name: "Manipur" },
  { code: "IN-MZ", name: "Mizoram" },
  { code: "IN-NL", name: "Nagaland" },
  { code: "IN-OD", name: "Odisha" },
  { code: "IN-PB", name: "Punjab" },
  { code: "IN-PY", name: "Puducherry" },
  { code: "IN-RJ", name: "Rajasthan" },
  { code: "IN-SK", name: "Sikkim" },
  { code: "IN-TN", name: "Tamil Nadu" },
  { code: "IN-TG", name: "Telangana" },
  { code: "IN-TR", name: "Tripura" },
  { code: "IN-UP", name: "Uttar Pradesh" },
  { code: "IN-UK", name: "Uttarakhand" },
  { code: "IN-WB", name: "West Bengal" },
] as const;

export const INDIAN_STATES_MAP: Record<string, IndianStateMeta> = INDIAN_STATES.reduce(
  (acc, state) => {
    acc[state.code] = state;
    return acc;
  },
  {} as Record<string, IndianStateMeta>
);

export const SMALL_REGION_CODES: readonly string[] = [
  "IN-CH", // Chandigarh
  "IN-DL", // Delhi
  "IN-PY", // Puducherry
  "IN-LD", // Lakshadweep
  "IN-AN", // Andaman and Nicobar Islands
  "IN-DH", // Dadra and Nagar Haveli and Daman and Diu
] as const;

export function getStateByCode(code: string): IndianStateMeta | undefined {
  if (!code) return undefined;
  return INDIAN_STATES_MAP[code.toUpperCase()];
}

export function isValidStateCode(code: string): boolean {
  if (!code) return false;
  return code.toUpperCase() in INDIAN_STATES_MAP;
}

export function getStateName(code: string): string {
  const state = getStateByCode(code);
  return state ? state.name : code;
}

export function isSmallRegion(code: string): boolean {
  if (!code) return false;
  return SMALL_REGION_CODES.includes(code.toUpperCase());
}

