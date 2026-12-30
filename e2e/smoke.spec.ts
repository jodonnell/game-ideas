import { readdirSync } from "node:fs"
import { expect, test, type Page } from "@playwright/test"

const watchErrors = (page: Page) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text())
  })
  return errors
}

for (const id of readdirSync("src/games")) {
  test(`${id} can be picked, played, begun again and left`, async ({
    page,
  }) => {
    const errors = watchErrors(page)
    await page.goto("/")
    // main.ts sets this once everything is loaded and shown.
    await expect(page.locator("html[data-started]")).toBeAttached()

    await page.locator(`.menu a[href="#${id}"]`).click()
    await expect(page.locator(".caption")).toBeVisible()
    await expect(page.locator("canvas")).toBeVisible()
    await expect(page.locator(".menu")).toHaveCount(0)
    await page.mouse.move(300, 300)
    await page.mouse.down()
    await page.keyboard.press("KeyD", { delay: 300 })
    await page.mouse.up()
    await page.keyboard.press("KeyR")
    await page.keyboard.press("KeyA", { delay: 300 })

    await page.keyboard.press("Escape")
    await expect(page.locator(".menu")).toBeVisible()
    await expect(page.locator(".caption")).toHaveCount(0)
    expect(errors).toEqual([])
  })
}
