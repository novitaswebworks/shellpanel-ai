import { expect, test, type Page } from "@playwright/test"

const EXPLANATION = {
  shell: "bash",
  parts: [
    { text: "tar", type: "command", explanation: "Archiving utility.", manPage: "tar" },
    { text: "-xzvf", type: "option", explanation: "Extract, gunzip, verbose, from file.", manPage: null },
    { text: "archive.tar.gz", type: "argument", explanation: "The archive to extract.", manPage: null },
  ],
  overall_explanation: "Extracts the gzip-compressed archive archive.tar.gz into the current directory.",
  risk_level: "medium",
  safety_notes: "Extraction can overwrite existing files with the same names.",
  examples: [{ command: "tar -tzvf archive.tar.gz", description: "List contents without extracting" }],
}

async function mockExplain(page: Page, body: object = EXPLANATION, status = 200) {
  const calls: string[] = []
  await page.route("**/api/explain", async (route) => {
    calls.push(route.request().postDataJSON().command)
    await route.fulfill({ status, json: body })
  })
  return calls
}

const prompt = (page: Page) => page.getByRole("textbox", { name: /shell command|describe/i })

test("explains a command, saves it to history and updates the URL", async ({ page }) => {
  const calls = await mockExplain(page)
  await page.goto("/")
  await prompt(page).fill("tar -xzvf archive.tar.gz")
  await prompt(page).press("Enter")

  await expect(page.getByText(EXPLANATION.overall_explanation)).toBeVisible()
  await expect(page.getByRole("heading", { name: /Breakdown · 3 tokens/i })).toBeVisible()
  await expect(page.getByRole("link", { name: /man tar/ })).toHaveAttribute("href", /man\.archlinux\.org/)
  // AI says medium, local check says low → the worse one wins
  await expect(page.locator("#safety-title").locator("..")).toContainText("Medium risk")
  await expect(page.getByRole("region", { name: /history/i }).getByText("tar -xzvf archive.tar.gz")).toBeVisible()
  await expect(page).toHaveURL(/\?c=tar%20-xzvf%20archive\.tar\.gz/)
  expect(calls).toEqual(["tar -xzvf archive.tar.gz"])
})

test("a shared link explains its command on load", async ({ page }) => {
  const calls = await mockExplain(page)
  await page.goto("/?c=" + encodeURIComponent("tar -xzvf archive.tar.gz"))
  await expect(page.getByText(EXPLANATION.overall_explanation)).toBeVisible()
  expect(calls).toEqual(["tar -xzvf archive.tar.gz"])
})

test("the local risk badge flags a fork bomb before anything is sent", async ({ page }) => {
  const calls = await mockExplain(page)
  await page.goto("/")
  await prompt(page).fill(":(){ :|:& };:")
  await expect(page.locator("form").getByText("Critical")).toBeVisible()
  expect(calls).toEqual([])
})

test("write mode generates a command and then explains it", async ({ page }) => {
  await page.route("**/api/generate", (route) =>
    route.fulfill({ json: { command: "tar -xzvf archive.tar.gz", notes: "Assumes a gzip archive." } }),
  )
  const calls = await mockExplain(page)
  await page.goto("/")
  await page.getByRole("tab", { name: "Write one for me" }).click()
  await prompt(page).fill("unpack archive.tar.gz")
  await prompt(page).press("Enter")

  await expect(page.getByText("Written for you · Assumes a gzip archive.")).toBeVisible()
  await expect(page.getByText(EXPLANATION.overall_explanation)).toBeVisible()
  await expect(page.getByRole("tab", { name: "Explain a command" })).toHaveAttribute("aria-selected", "true")
  expect(calls).toEqual(["tar -xzvf archive.tar.gz"])
})

test("shows a retryable error when the API fails", async ({ page }) => {
  await mockExplain(page, { error: "The AI couldn't explain that command. Please try again." }, 502)
  await page.goto("/")
  await prompt(page).fill("ls -la")
  await prompt(page).press("Enter")
  // filter: Next.js also renders an empty role="alert" route announcer
  await expect(page.getByRole("alert").filter({ hasText: "Couldn't explain that one." })).toBeVisible()
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible()
})

test("feedback buttons record a vote once", async ({ page }) => {
  await mockExplain(page)
  await page.goto("/")
  await prompt(page).fill("tar -xzvf archive.tar.gz")
  await prompt(page).press("Enter")
  await page.getByRole("button", { name: "Yes, accurate" }).click()
  await expect(page.getByRole("status")).toContainText("Thanks")
  await expect(page.getByRole("button", { name: "Yes, accurate" })).toHaveCount(0)
})

test("the bash parser loads and sharpens the risk check", async ({ page }) => {
  await page.goto("/")
  const input = prompt(page)
  // hidden behind ";" — caught immediately, before or after the parser loads
  await input.fill("cd /tmp;rm -rf ~/scratch")
  await expect(page.locator("form").getByText("Critical")).toBeVisible()
  // "rm" inside an echo string: the regex fallback over-flags it, the parser knows better
  await input.fill('echo "never rm anything"')
  await expect(page.locator("form").getByText("Low risk")).toBeVisible({ timeout: 10_000 })
  // parsed highlighting: the redirect operator is its own coloured token
  await input.fill("ls 2>&1 | head")
  await expect(page.locator("form span", { hasText: /^>&$/ })).toBeVisible()
})

test("each flag shows the real man page text under the AI explanation", async ({ page }) => {
  await mockExplain(page)
  await page.route("**/api/man?*", (route) => {
    const name = new URL(route.request().url()).searchParams.get("name")
    return route.fulfill({
      json: {
        found: true, url: `https://man.archlinux.org/man/${name}.1`, summary: "tar - an archiving utility",
        flags: { "-xzvf": [
          { flag: "-x", header: "-x, --extract, --get", text: "Extract files from an archive." },
          { flag: "-z", header: "-z, --gzip", text: "Filter the archive through gzip(1)." },
        ] },
      },
    })
  })
  await page.goto("/?c=" + encodeURIComponent("tar -xzvf archive.tar.gz"))
  await expect(page.getByText("from man tar")).toBeVisible()
  await expect(page.getByText("-x, --extract, --get")).toBeVisible()
  await expect(page.getByText("tar - an archiving utility")).toBeVisible()
  await expect(page.getByRole("link", { name: /man tar/ })).toHaveAttribute("href", "https://man.archlinux.org/man/tar.1")
})
