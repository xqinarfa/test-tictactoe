import { useCallback, useState } from 'react';

const SNOW_STORAGE_KEY = 'snow_enabled';

function getStoredSnow(): boolean {
  try {
    const value = localStorage.getItem(SNOW_STORAGE_KEY);
    if (value === 'false') return false;
    if (value === 'true') return true;
    return true;
  } catch {
    return true;
  }
}

export function useSnow() {
  const [snowEnabled, setSnowEnabled] = useState<boolean>(getStoredSnow);

  const toggleSnow = useCallback(() => {
    setSnowEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SNOW_STORAGE_KEY, String(next));
      } catch {
        // Abaikan jika storage tidak tersedia
      }
      return next;
    });
  }, []);

  return {
    snowEnabled,
    toggleSnow,
  };
}
