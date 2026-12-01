export type TokenType = "command" | "option" | "argument" | "pipe" | "redirect" | "operator" | "text"

export interface Token {
  text: string
  type: TokenType
}

/**
 * Lightweight, display-only shell tokenizer for syntax colouring.
 * Concatenating every token's text always reproduces the input exactly.
 */
export function tokenize(command: string): Token[] {
  const parts: Token[] = []
  let atCommand = true // next word starts a command (line start, after | && || ; &, or after sudo)
  let quote = "" // open quote char while inside a multi-word quoted string
  let quoted = ""

  for (const token of command.split(/(\s+)/)) {
    if (!token) continue

    if (quote) {
      quoted += token
      if (token.includes(quote)) {
        parts.push({ text: quoted, type: "argument" })
        quote = quoted = ""
        atCommand = false
      }
      continue
    }

    if (!token.trim()) {
      parts.push({ text: token, type: "text" })
      continue
    }

    const q = token[0]
    if (q === '"' || q === "'") {
      if (token.length > 1 && token.slice(1).includes(q)) {
        parts.push({ text: token, type: "argument" })
        atCommand = false
      } else {
        quote = q
        quoted = token
      }
      continue
    }

    if (token === "|") {
      parts.push({ text: token, type: "pipe" })
      atCommand = true
    } else if (/^(&&|\|\||;|&)$/.test(token)) {
      parts.push({ text: token, type: "operator" })
      atCommand = true
    } else if (/^(\d*[<>]{1,2}|&>|[<>]&\d*)$/.test(token)) {
      parts.push({ text: token, type: "redirect" })
    } else if (token.startsWith("-")) {
      parts.push({ text: token, type: "option" })
    } else if (atCommand) {
      parts.push({ text: token, type: "command" })
      atCommand = token === "sudo"
    } else {
      parts.push({ text: token, type: "argument" })
    }
  }

  if (quote) parts.push({ text: quoted, type: "argument" }) // unterminated quote: keep the text
  return parts
}
