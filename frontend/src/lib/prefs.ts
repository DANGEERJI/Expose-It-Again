export interface UserPreferences {
  hideStatePicker: boolean;
}

const DEFAULT_PREFS: UserPreferences = {
  hideStatePicker: false,
};

function getStorageKey(username: string): string {
  const clean = username.trim().toLowerCase();
  return `exposeit:prefs:${clean}`;
}

export function getUserPrefs(username?: string): UserPreferences {
  if (!username || typeof window === "undefined") {
    return { ...DEFAULT_PREFS };
  }

  try {
    const raw = localStorage.getItem(getStorageKey(username));
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw);
    return {
      hideStatePicker: Boolean(parsed.hideStatePicker),
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function setUserPrefs(
  username: string,
  prefs: Partial<UserPreferences>
): void {
  if (!username || typeof window === "undefined") {
    return;
  }

  try {
    const current = getUserPrefs(username);
    const updated: UserPreferences = {
      ...current,
      ...prefs,
    };
    localStorage.setItem(getStorageKey(username), JSON.stringify(updated));
  } catch {
    // Ignore localStorage errors (e.g. quota, private mode)
  }
}

