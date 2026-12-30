import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('Startseite lädt und ist barrierefrei', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Budget' })).toBeVisible()
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(result.violations).toEqual([])
})
