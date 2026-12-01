import type { Metadata } from "next"
import { ShellExplainer } from "@/components/shell-explainer"
import { MAX_COMMAND_LENGTH } from "@/lib/site"

type Props = { searchParams: Promise<{ c?: string | string[]; mode?: string | string[] }> }

const sharedCommand = async (searchParams: Props["searchParams"]) => {
  const c = (await searchParams).c
  return (Array.isArray(c) ? c[0] : c)?.trim().slice(0, MAX_COMMAND_LENGTH) ?? ""
}

// Shared links (/?c=<command>) get their own title and preview card.
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const c = await sharedCommand(searchParams)
  if (!c) return {}
  const short = c.length > 60 ? `${c.slice(0, 57)}…` : c
  const image = `/og?c=${encodeURIComponent(c)}`
  return {
    title: `Explain: ${short}`,
    description: `What \`${short}\` does — every flag, pipe and redirect explained, with a risk check.`,
    openGraph: { title: `What does \`${short}\` do?`, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", images: [image] },
    // one canonical page; shared variants shouldn't be indexed as duplicates
    robots: { index: false, follow: true },
  }
}

export default async function Page({ searchParams }: Props) {
  // ?mode=write comes from the installed app's "Write a command" shortcut
  const mode = (await searchParams).mode === "write" ? "write" : "explain"
  return <ShellExplainer initialCommand={await sharedCommand(searchParams)} initialMode={mode} />
}
