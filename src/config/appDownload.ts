/** Public configuration for the JSSG Jain Community mobile app download page. */
export const APP_DOWNLOAD_CONFIG = {
  route: "/download-app",
  apkUrl: "https://admin.jssg.cloud/JSSG_installation_(08-12-2026).apk",
  apkFileName: "JSSG_installation_(08-12-2026).apk",
  releaseDate: "08-12-2026",
  platform: "Android APK",
  playStoreUrl: "",
  appStoreUrl: "",
} as const

/** Returns the full shareable URL for the public app download page. */
export function getShareableAppDownloadUrl(): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}${APP_DOWNLOAD_CONFIG.route}`
  }
  return `https://admin.jssg.cloud${APP_DOWNLOAD_CONFIG.route}`
}
