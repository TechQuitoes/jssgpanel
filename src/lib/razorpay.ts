export function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && (window as any).Razorpay) {
      resolve(true)
      return
    }
    const script = document.createElement("script")
    script.src = "https://checkout.razorpay.com/v1/checkout.js"
    script.async = true
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
}

export function isRazorpayTarget(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest(".razorpay-container"))
}

export function isRazorpayModalOpen(): boolean {
  if (typeof document === "undefined") return false
  const containers = document.querySelectorAll(".razorpay-container")
  for (const el of containers) {
    const style = window.getComputedStyle(el)
    if (style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0") {
      return true
    }
  }
  return false
}
