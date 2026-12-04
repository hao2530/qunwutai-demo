import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { seedTwoTasks } from './helpers'

async function navigate(page: Page, label: string) {
  const nav = page.locator('.ds-glass-nav')
  const button = nav.getByRole('button', { name: label === '事项' ? /事项$/ : label, exact: true })
  if (await button.isVisible()) await button.click()
  else {
    await nav.getByRole('button', { name: '更多', exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name: label, exact: true }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
  }
}

test('主题可切换、持久化，并保留 Material 主色偏好', async ({ page }) => {
  await page.goto('/?page=display')
  const picker = page.getByRole('combobox', { name: '主色', exact: true })
  await picker.click()
  await page.getByRole('option', { name: /海蓝/ }).click()
  await expect(picker).toHaveText(/海蓝/)
  await page.getByRole('button', { name: '课间 · Campus', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-design-theme', 'campus')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-design-theme', 'campus')
  await expect(picker).toBeVisible()
  await expect(picker).toBeDisabled()
  await page.getByRole('button', { name: 'Material', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-design-theme', 'material')
  await expect(picker).toBeEnabled()
  await expect(picker).toHaveText(/海蓝/)
})

test('预览 URL 不会覆盖用户新选择，动效开关可持久保存', async ({ page }) => {
  await page.goto('/?theme=campus&mode=dark&page=display')
  await expect(page.locator('html')).toHaveAttribute('data-color-scheme', 'dark')
  await page.getByRole('switch', { name: '界面动效', exact: true }).uncheck()
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')
  await page.getByRole('button', { name: 'Material', exact: true }).click()
  await page.getByRole('button', { name: '浅色', exact: true }).click()
  await expect(page).not.toHaveURL(/theme=campus|mode=dark/)
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-design-theme', 'material')
  await expect(page.locator('html')).toHaveAttribute('data-color-scheme', 'light')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')
  await expect(page.getByRole('switch', { name: '界面动效', exact: true })).not.toBeChecked()
})

test('课间共用事项状态、排序、详情，切回 Material 不丢失', async ({ page }) => {
  await page.goto('/?theme=campus&mode=dark&page=tasks')
  await seedTwoTasks(page)
  const cards = page.locator('[data-task-id]')
  const before = await cards.evaluateAll(elements => elements.map(element => element.getAttribute('data-task-id')))
  const title = await cards.first().locator('.ds-task-title').innerText()
  const card = page.locator(`[data-task-id="${before[0]}"]`)
  await card.getByRole('button', { name: `调整：${title}` }).click()
  await page.getByRole('menuitem', { name: '下移', exact: true }).click()
  await expect(cards.nth(1)).toHaveAttribute('data-task-id', before[0]!)
  await card.locator('.ds-task-title').click()
  await expect(page.getByRole('dialog', { name: title, exact: true })).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: '关闭', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await card.getByRole('button', { name: `完成：${title}`, exact: true }).click()
  await expect(card).toHaveCount(0)
  await navigate(page, '显示')
  await page.getByRole('button', { name: 'Material', exact: true }).click()
  await navigate(page, '事项')
  await page.getByRole('group', { name: '事项状态', exact: true }).getByRole('button', { name: /已完成/ }).click()
  await expect(card.locator('.ds-task-title')).toHaveText(title)
})

test('课间共用卡片布局保留键盘拖动排序', async ({ page }) => {
  await page.goto('/?theme=campus&page=tasks')
  await seedTwoTasks(page)
  const cards = page.locator('[data-task-id]')
  const before = await cards.evaluateAll(elements => elements.map(element => element.getAttribute('data-task-id')))
  const secondTitle = await cards.nth(1).locator('.ds-task-title').innerText()
  await page.locator('.ds-drag-handle').first().focus()
  await page.keyboard.press('Space', { delay: 50 })
  await expect(page.locator('.is-dragging[data-task-id]')).toHaveCount(1)
  await page.keyboard.press(page.viewportSize()!.width > 700 ? 'ArrowRight' : 'ArrowDown')
  await expect(page.getByRole('status').filter({ hasText: `移至${secondTitle}` })).toBeAttached()
  await page.keyboard.press('Space')
  await expect.poll(() => cards.evaluateAll(elements => elements.map(element => element.getAttribute('data-task-id')))).toEqual([before[1], before[0], ...before.slice(2)])
})

for (const mode of ['light', 'dark']) {
  for (const label of ['事项', '今天', '课表', '提醒', '消息接入', '数据', '显示']) {
    test(`课间 ${mode} · ${label}布局、导航、可访问性`, async ({ page }) => {
      await page.goto(`/?theme=campus&mode=${mode}&page=tasks`)
      await expect(page.locator('.ds-app')).toHaveAttribute('data-navigation', 'bottom')
      await expect(page.locator('.ds-glass-nav')).toBeVisible()
      await navigate(page, label)
      await expect(page.getByRole('main', { name: label, exact: true })).toBeVisible()
      await page.locator('.ds-page-transition').evaluate(async element => { await Promise.allSettled(element.getAnimations().map(animation => animation.finished)) })
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
      expect(results.violations.map(item => ({ id: item.id, nodes: item.nodes.map(node => ({ target: node.target, summary: node.failureSummary })) })), label).toEqual([])
    })
  }
}

test('系统减少动态效果优先于界面动效开关', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?theme=campus&page=display')
  await expect(page.getByRole('switch', { name: '界面动效', exact: true })).toBeChecked()
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')
  await expect(page.locator('.ds-page-transition')).toHaveCSS('animation-name', 'none')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'full')
  await navigate(page, '事项')
  await expect(page.locator('.ds-page-transition')).toHaveCSS('animation-name', 'ds-page-enter')
})
