import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

async function navigate(page: Page, label: string) {
  const nav = page.getByRole('navigation', { name: '主导航' })
  const button = nav.getByRole('button', { name: label === '事项' ? /事项$/ : label, exact: true })
  if (await button.isVisible()) await button.click()
  else {
    await nav.getByRole('button', { name: '更多', exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name: label, exact: true }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
  }
}

async function layout(page: Page) {
  return page.evaluate(() => {
    const selectors = ['.ds-main', '.ds-glass-nav', '.ds-add-task', '.ds-page-transition', '.ds-task-list', '.ds-task-card', '.ds-course-weekbar']
    return selectors.map(selector => {
      const element = document.querySelector(selector)
      if (!element) return null
      const rect = element.getBoundingClientRect()
      return { selector, x: Math.round(rect.x), y: Math.round(rect.y + window.scrollY), width: Math.round(rect.width), height: Math.round(rect.height) }
    })
  })
}

test('导航位置独立保存，两个主题所有页面保持相同布局', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto('/?page=display')
  await expect(page.getByRole('button', { name: '底部', exact: true })).toHaveAttribute('aria-pressed', 'true')
  for (const position of ['left', 'bottom']) {
    await navigate(page, '显示')
    await page.getByRole('button', { name: position === 'left' ? '左侧' : '底部', exact: true }).click()
    await page.reload()
    await expect(page.locator('.ds-app')).toHaveAttribute('data-navigation', position)
    for (const label of ['今天', '事项', '课表', '提醒', '消息接入', '数据', '显示']) {
      await navigate(page, '显示')
      await page.getByRole('button', { name: 'Material', exact: true }).click()
      await navigate(page, label)
      await page.evaluate(() => window.scrollTo(0, 0))
      const material = await layout(page)
      await navigate(page, '显示')
      await page.getByRole('button', { name: '课间 · Campus', exact: true }).click()
      await expect(page.locator('.ds-app')).toHaveAttribute('data-navigation', position)
      await navigate(page, label)
      await page.evaluate(() => window.scrollTo(0, 0))
      expect(await layout(page), `${position} / ${label}`).toEqual(material)
    }
  }
})

for (const theme of ['material', 'campus']) {
  test(`${theme} 左侧导航在所有视口可用且不遮挡内容`, async ({ page }) => {
    test.setTimeout(90_000)
    await page.goto(`/?theme=${theme}&page=display`)
    await page.getByRole('button', { name: '左侧', exact: true }).click()
    const nav = page.getByRole('navigation', { name: '主导航' })
    await expect(nav.getByRole('button', { name: '更多', exact: true })).toBeHidden()
    for (const label of ['今天', '事项', '课表', '提醒', '消息接入', '数据', '显示']) {
      await navigate(page, label)
      await expect(page.getByRole('main')).toHaveAttribute('aria-label', label)
      await page.evaluate(async () => {
        await Promise.allSettled(document.getAnimations().filter(animation => animation.effect?.getComputedTiming().iterations !== Infinity).map(animation => animation.finished))
      })
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), { message: label }).toBeLessThanOrEqual(1)
      const navBox = await nav.boundingBox()
      const mainBox = await page.getByRole('main').boundingBox()
      expect(navBox!.x + navBox!.width).toBeLessThanOrEqual(mainBox!.x)
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
      expect(results.violations.map(item => ({ id: item.id, nodes: item.nodes.map(node => node.target) })), label).toEqual([])
    }
    await page.setViewportSize({ width: page.viewportSize()!.width, height: 320 })
    const buttons = nav.getByRole('button').filter({ visible: true })
    await buttons.first().focus()
    for (let index = 0; index < 8; index += 1) {
      if (index) await page.keyboard.press('Tab')
      await expect(buttons.nth(index)).toBeFocused()
      const buttonBox = await buttons.nth(index).boundingBox()
      const navBox = await nav.boundingBox()
      expect(buttonBox!.y).toBeGreaterThanOrEqual(navBox!.y)
      expect(buttonBox!.y + buttonBox!.height).toBeLessThanOrEqual(navBox!.y + navBox!.height)
    }
    await nav.getByRole('button', { name: '显示', exact: true }).click()
    await page.getByRole('group', { name: '材质主题', exact: true }).getByRole('button', { name: '经典', exact: true }).click()
    await expect(nav).toHaveClass(/is-solid/)
    await page.getByRole('button', { name: '底部', exact: true }).click()
    await expect(page.locator('.ds-app')).toHaveAttribute('data-navigation', 'bottom')
    await page.reload()
    await expect(page.locator('.ds-app')).toHaveAttribute('data-navigation', 'bottom')
  })
}
