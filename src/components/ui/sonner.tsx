import type { CSSProperties } from "react"
import { Toaster as Sonner } from "sonner"

import { useIsMobile } from "@/hooks/useIsMobile"
import { MAX_TOASTS } from "@/context/toast"
import { useSaveBarShown } from "@/components/ui/save-bar"

/*
  Suite spec 0016 AC-11: sonner only stacks and swipes; every toast is our own Toast (showToast
  in context/toast.ts). Bottom right from 768px up, top center below it, at most 3, 380px wide,
  in the toast layer (z 40). While a SaveBar shows they sit 88px higher. On phones they start
  below the 64px top bar, so a toast (an error stays until closed) never covers the bell or menu.
*/
const TOP_BAR_PX = 64
const toasterStyle = {
  "--width": "380px",
  zIndex: 40,
} as CSSProperties

function Toaster() {
  const isMobile = useIsMobile()
  const barShown = useSaveBarShown((state) => state.shown > 0)
  return (
    <Sonner
      position={isMobile ? "top-center" : "bottom-right"}
      // The session warning never counts toward the 3 (suite spec 0019, AC-25)
      visibleToasts={MAX_TOASTS + 1}
      gap={8}
      offset={barShown ? 24 + 88 : 24}
      mobileOffset={{ top: TOP_BAR_PX + 8, left: 8, right: 8 }}
      style={toasterStyle}
      toastOptions={{ unstyled: true, className: "w-full" }}
    />
  )
}

export { Toaster }
