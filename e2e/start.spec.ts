import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('Startseite lädt und ist barrierefrei', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Budget' })).toBeVisible()
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(result.violations).toEqual([])
})

test('Startseite verlinkt den Quellcode', async ({ page }) => {
  await page.goto('/')
  const link = page.getByRole('link', { name: 'Quellcode auf GitHub' })
  await expect(link).toBeVisible()
  await expect(link).toHaveAttribute('href', 'https://github.com/mokkinger/budget_v2')
})

for (const [environment, banners] of [['test', 1], ['production', 0]] as const) {
  test(`Test-Kennzeichnung in der Umgebung ${environment}`, async ({ page }) => {
    await page.route('**/api/env', (route) => route.fulfill({ json: { environment } }))
    const answered = page.waitForResponse('**/api/env')
    await page.goto('/')
    await answered
    await expect(page.getByRole('complementary', { name: 'Umgebung' })).toHaveCount(banners)
  })
}

test('Seite läuft unter der Content-Security-Policy', async ({ page }) => {
  const blocked: string[] = []
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) blocked.push(message.text())
  })
  await page.route('**/api/env', (route) => route.fulfill({ json: { environment: 'test' } }))
  const response = await page.goto('/')
  expect(response?.headers()['content-security-policy']).toContain("default-src 'self'")
  await expect(page.getByRole('complementary', { name: 'Umgebung' })).toHaveCSS('background-color', 'rgb(122, 31, 0)')
  expect(blocked).toEqual([])
})
