// Copies the tree-sitter runtime + bash grammar into public/wasm so the browser can fetch them
// and the server can read them from disk. Runs before dev/build/test.
import { copyFileSync, mkdirSync } from "node:fs"
import { join } from "node:path"

const root = join(import.meta.dirname, "..")
const out = join(root, "public", "wasm")
mkdirSync(out, { recursive: true })
for (const [pkg, file] of [
  ["web-tree-sitter", "web-tree-sitter.wasm"],
  ["tree-sitter-bash", "tree-sitter-bash.wasm"],
]) {
  copyFileSync(join(root, "node_modules", pkg, file), join(out, file))
}
