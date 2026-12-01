import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ShellPanel AI — explain any shell command",
    short_name: "ShellPanel",
    description: "Every flag, pipe and redirect explained, with a risk check before you run it.",
    start_url: "/",
    display: "standalone",
    background_color: "#0e0e11",
    theme_color: "#0e0e11",
    categories: ["developer", "productivity", "utilities"],
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  }
}
