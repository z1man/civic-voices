import * as React from "react"

// The menu takes 256 pixels. On a tablet or in a small window, the page needs them, so the menu opens over it as on a phone.
// The same width as `min-[72rem]:` in components/ui/sidebar.tsx.
const MOBILE_BREAKPOINT = 1152

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
  mql.addEventListener("change", onChange)
  return () => mql.removeEventListener("change", onChange)
}

export function useIsMobile() {
  return React.useSyncExternalStore(
    subscribe,
    () => window.innerWidth < MOBILE_BREAKPOINT,
    () => false
  )
}
