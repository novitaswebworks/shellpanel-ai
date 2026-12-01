import { ThemeProvider } from "@/components/theme-provider"
import { FAQ } from "@/lib/faq"
import { SITE_NAME, SITE_URL } from "@/lib/site"
import { Analytics } from "@vercel/analytics/next"
import { GeistMono } from "geist/font/mono"
import { GeistSans } from "geist/font/sans"
import type { Metadata, Viewport } from "next"
import type React from "react"
import "./globals.css"

const DESCRIPTION =
  "Paste any shell command and get every flag, pipe and redirect explained in plain English — with a risk check before you run it. Free AI explainer for bash, zsh and Linux commands."

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafaf8" },
    { media: "(prefers-color-scheme: dark)", color: "#0e0e10" },
  ],
}

// Icons, manifest, OG image, robots and sitemap come from the app/ file conventions.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "ShellPanel AI — Explain Any Shell Command Before You Run It",
    template: `%s | ${SITE_NAME}`,
  },
  description: DESCRIPTION,
  keywords: [
    "explain shell command",
    "bash command explainer",
    "linux command explanation",
    "shell command safety checker",
    "explain bash flags",
    "is this command safe",
    "sed awk grep explained",
    "piping and redirection explained",
  ],
  applicationName: SITE_NAME,
  creator: SITE_NAME,
  publisher: SITE_NAME,
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large" },
  },
  openGraph: {
    title: "ShellPanel AI — read the command before it reads your disk",
    description: DESCRIPTION,
    url: "/",
    siteName: SITE_NAME,
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "ShellPanel AI — read the command before it reads your disk",
    description: DESCRIPTION,
  },
  alternates: { canonical: "/" },
  // iOS home-screen app: full-screen, status bar over the dark header
  appleWebApp: { capable: true, title: "ShellPanel", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
  category: "technology",
}

const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: SITE_NAME,
    description: DESCRIPTION,
    url: SITE_URL,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  },
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/apple-icon`,
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map(([q, a]) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  },
]

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr" data-scroll-behavior="smooth" className={`${GeistSans.variable} ${GeistMono.variable} antialiased`} suppressHydrationWarning>
      <body className="font-sans">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
          {children}
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  )
}
