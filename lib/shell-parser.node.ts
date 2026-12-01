import { Language, Parser } from "web-tree-sitter"

type ReadFile = (path: string) => Promise<Uint8Array>

/** Node loader shared by the server and the tests: WASM bytes from a directory, no URLs. */
export async function loadAnalyzerFrom(dir: string, read: ReadFile): Promise<Parser> {
  const [runtime, grammar] = await Promise.all([read(`${dir}/web-tree-sitter.wasm`), read(`${dir}/tree-sitter-bash.wasm`)])
  await Parser.init({ wasmBinary: runtime })
  const parser = new Parser()
  parser.setLanguage(await Language.load(grammar))
  return parser
}
