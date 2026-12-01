import { expect, test } from "@playwright/test"

const SAVED = {
  id: "t1",
  command: "tar -xzvf archive.tar.gz",
  parts: [{ text: "tar", type: "command", explanation: "Archiving utility.", manPage: "tar" }],
  overall_explanation: "Extracts archive.tar.gz into the current directory.",
  safety_notes: "",
  examples: [],
  timestamp: Date.now(),
  isFavorite: false,
  tags: [],
  shell: "bash",
  risk_level: "medium",
}

test("manifest is installable: icons load and shortcuts exist", async ({ request }) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json()
  expect(manifest.display).toBe("standalone")
  expect(manifest.icons.map((i: { purpose?: string }) => i.purpose)).toEqual(expect.arrayContaining(["any", "maskable"]))
  for (const icon of manifest.icons) {
    const res = await request.get(icon.src)
    expect(res.status(), icon.src).toBe(200)
  }
  expect(manifest.shortcuts.length).toBeGreaterThan(0)
  expect(manifest.share_target.params.text).toBe("c")
})

test("opens offline and restores a saved explanation from history", async ({ page, context }) => {
  await page.goto("/")
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.evaluate((item) => localStorage.setItem("shell-panel-command-history", JSON.stringify([item])), SAVED)
  await page.reload() // now controlled by the service worker

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Read the command")
  await expect(page.getByText("You're offline.")).toBeVisible()
  await expect(page.getByRole("button", { name: /^Explain/ })).toBeDisabled()

  await page.getByRole("region", { name: /recent/i }).getByText(SAVED.command).click()
  await expect(page.getByText(SAVED.overall_explanation)).toBeVisible()
  await context.setOffline(false)
})

test("?mode=write opens the write tab (home-screen shortcut)", async ({ page }) => {
  await page.goto("/?mode=write")
  await expect(page.getByRole("tab", { name: "Write one for me" })).toHaveAttribute("aria-selected", "true")
})

test("mobile: bottom bar brings the prompt back after scrolling a result", async ({ page, isMobile }) => {
  test.skip(!isMobile, "bottom bar is mobile-only")
  await page.route("**/api/explain", (route) =>
    route.fulfill({ json: { ...SAVED, parts: SAVED.parts, examples: [] } }),
  )
  await page.goto("/")
  const input = page.getByRole("textbox", { name: /shell command/i })
  await input.fill("tar -xzvf archive.tar.gz")
  await input.press("Enter")
  await expect(page.getByText(SAVED.overall_explanation)).toBeVisible()

  await page.mouse.wheel(0, 1500)
  const bar = page.getByRole("button", { name: /explain another command/i })
  await expect(bar).toBeVisible()
  await bar.click()
  await expect(input).toBeFocused()
  await expect(bar).toBeHidden()
})

test("mobile: nothing overflows the viewport on a long result", async ({ page, isMobile }) => {
  test.skip(!isMobile, "mobile layout check")
  const long = "ps aux | grep nginx | awk '{print $2}' | xargs -r kill -9 && echo done-with-a-very-long-unbreakable-token-here"
  await page.route("**/api/explain", (route) =>
    route.fulfill({ json: { ...SAVED, command: long, examples: [{ command: long, description: "x" }] } }),
  )
  await page.goto("/?c=" + encodeURIComponent(long))
  await expect(page.getByText(SAVED.overall_explanation)).toBeVisible()
  const overflowing = await page.evaluate(() => {
    const vw = window.innerWidth
    return [...document.querySelectorAll("main section")].filter((el) => el.getBoundingClientRect().right > vw + 1).length
  })
  expect(overflowing).toBe(0)
})
