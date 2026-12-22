import { useCallback, useSyncExternalStore } from "react";

/** true jika media query cocok. Saat SSR selalu false. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    [query],
  );

  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Breakpoint sama dengan .admin-layout di globals.css (PrimeFlex "lg" = 992px). */
export function useIsMobile(): boolean {
  return useMediaQuery("(max-width: 991px)");
}
