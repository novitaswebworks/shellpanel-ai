// Shared by the page and the FAQPage JSON-LD in layout.tsx
export const FAQ = [
  ["How accurate are the explanations?", "They come from a large language model and are usually right, but treat them as a second opinion — check the man page before running anything critical."],
  ["Does it run my command?", "Never. Commands are only sent as text for analysis. The risk badge is computed locally in your browser before anything is sent."],
  ["Which shells are supported?", "bash, zsh and POSIX sh. PowerShell isn't supported yet."],
  ["Where is my history stored?", "Only in your browser's localStorage. Clearing site data removes it."],
] as const
