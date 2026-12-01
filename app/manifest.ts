import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "ShellPanel AI — explain any shell command",
    short_name: "ShellPanel",
    description: "Every flag, pipe and redirect explained, with a risk check before you run it. Works offline for your history.",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#0e0e11",
    theme_color: "#0e0e11",
    categories: ["developer", "productivity", "utilities"],
    icons: [
      { src: "/icons/192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
    shortcuts: [
      { name: "Explain a command", url: "/?source=shortcut", icons: [{ src: "/icons/192.png", sizes: "192x192" }] },
      { name: "Write a command", short_name: "Write", url: "/?mode=write&source=shortcut", icons: [{ src: "/icons/192.png", sizes: "192x192" }] },
    ],
    // Android: share text from any app (a README, a chat) straight into ShellPanel
    share_target: { action: "/", method: "GET", enctype: "application/x-www-form-urlencoded", params: { text: "c" } },
  }
}
