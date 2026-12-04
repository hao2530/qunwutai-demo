import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

async function savedSettings(page: Page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('qw-md3-design') ?? '{}') as Record<string, unknown>)
}

test('主色与字体下拉使用一致的字号、字重和选项高度', async ({ page }) => {
  await page.goto('/?page=display')
  const menuStyle = async (label: string) => {
    const field = page.getByRole('combobox', { name: label, exact: true })
    await field.click()
    const option = page.getByRole('option').first()
    await expect(option).toBeVisible()
    const style = await option.evaluate(element => {
      const { fontSize, fontWeight, minHeight, paddingInlineStart } = getComputedStyle(element)
      return { fontSize, fontWeight, minHeight, paddingInlineStart }
    })
    await page.keyboard.press('Escape')
    await expect(field).toBeFocused()
    return style
  }
  expect(await menuStyle('主色')).toEqual(await menuStyle('字体'))
})

test('短视口中的主色列表从选择框下沿展开，并可滚动选到最后一项', async ({ page }) => {
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 520 })
  await page.goto('/?page=display')
  const picker = page.getByRole('combobox', { name: '主色', exact: true, includeHidden: true })
  await picker.evaluate(field => {
    window.scrollBy({ top: field.getBoundingClientRect().bottom - window.innerHeight + 30, behavior: 'instant' })
  })
  await picker.press('Enter')
  const listbox = page.getByRole('listbox')
  await expect(listbox).toBeVisible()
  const menu = listbox.locator('..')
  await expect.poll(async () => {
    const field = (await picker.locator('..').boundingBox())!
    const panel = (await menu.boundingBox())!
    return Math.abs(panel.y - (field.y + field.height))
  }).toBeLessThanOrEqual(1)
  await expect.poll(() => menu.evaluate(panel => {
    const bounds = panel.getBoundingClientRect()
    return bounds.bottom <= window.innerHeight && panel.scrollHeight > panel.clientHeight && panel.clientHeight > 48
  })).toBe(true)
  await page.keyboard.press('Escape')
  await expect(picker).toBeFocused()
  await picker.click()
  await listbox.getByRole('option', { name: '岩灰' }).click()
  await expect(picker).toHaveText(/岩灰/)
  await expect.poll(async () => (await savedSettings(page)).seed).toBe('#526070')
})

test('具名色板下拉选择即应用，刷新后保留', async ({ page }) => {
  await page.goto('/?page=display')
  const picker = page.getByRole('combobox', { name: '主色', exact: true })
  await expect(picker).toBeVisible()
  await expect(page.getByRole('textbox', { name: '自定义主色' })).toHaveCount(0)
  await picker.click()
  await expect(page.getByRole('listbox')).toBeVisible()
  await expect(page.getByRole('option')).toHaveCount(12)
  await page.getByRole('option', { name: /海蓝/ }).click()
  await expect.poll(async () => (await savedSettings(page)).seed).toBe('#00639b')
  await expect(picker).toHaveText(/海蓝/)
  await picker.click()
  const violet = page.getByRole('option', { name: /鸢紫/ })
  await violet.focus()
  await violet.press('Space')
  await expect.poll(async () => (await savedSettings(page)).seed).toBe('#65558f')
  await page.reload()
  await expect(picker).toHaveText(/鸢紫/)
})

test('已有任意自定义色显示色样和选中状态，不要求输入 hex', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('qw-md3-design', JSON.stringify({ seed: '#AbCDeF' })))
  await page.goto('/?page=display')
  const picker = page.getByRole('combobox', { name: '主色', exact: true })
  await expect(picker).toHaveText(/自定义/)
  await expect(picker.locator('.ds-color-swatch')).toHaveCSS('background-color', 'rgb(171, 205, 239)')
  await expect(page.getByRole('textbox', { name: '自定义主色' })).toHaveCount(0)
  await picker.click()
  await expect(page.getByRole('option', { name: '自定义', exact: true })).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('option', { name: /苔绿/ }).click()
  await expect.poll(async () => (await savedSettings(page)).seed).toBe('#486747')
})

test('时区支持中文城市别名、IANA 与大小写无关检索', async ({ page }) => {
  await page.goto('/?page=display')
  const search = page.getByRole('combobox', { name: '时区', exact: true })
  await expect(search).toHaveValue('跟随系统')
  for (const [query, zone] of [['武汉', 'Asia/Shanghai'], ['旧金山', 'America/Los_Angeles'], ['asia/tokyo', 'Asia/Tokyo'], ['new york', 'America/New_York']]) {
    await search.fill(query)
    await page.getByRole('option', { name: new RegExp(zone) }).click()
    await expect.poll(async () => (await savedSettings(page)).timeZone).toBe(zone)
  }
  await page.reload()
  await expect(search).toHaveValue(/America\/New_York/)
})

test('时区支持键盘选取、Home/End 和恢复跟随系统', async ({ page }) => {
  await page.goto('/?page=display')
  const search = page.getByRole('combobox', { name: '时区', exact: true })
  await search.fill('  纽约  ')
  await expect(page.getByRole('option', { name: /America\/New_York/ })).toBeVisible()
  await search.press('ArrowDown')
  await search.press('Enter')
  await expect.poll(async () => (await savedSettings(page)).timeZone).toBe('America/New_York')
  await search.fill('')
  await search.press('ArrowDown')
  await expect(page.getByRole('listbox')).toBeVisible()
  await search.press('End')
  const lastId = await page.getByRole('option').last().getAttribute('id')
  await expect(search).toHaveAttribute('aria-activedescendant', lastId!)
  await search.press('Home')
  const system = page.getByRole('option', { name: '跟随系统', exact: true })
  await expect(search).toHaveAttribute('aria-activedescendant', (await system.getAttribute('id'))!)
  await search.press('Enter')
  await expect(search).toHaveValue('跟随系统')
  await expect.poll(async () => (await savedSettings(page)).timeZone).toBe('system')
})

test('无结果与取消搜索不会覆盖当前时区', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('qw-md3-design', JSON.stringify({ timeZone: 'Asia/Tokyo' })))
  await page.goto('/?page=display')
  const search = page.getByRole('combobox', { name: '时区', exact: true })
  await search.fill('不存在的城市xyz')
  await expect(page.getByRole('status').filter({ hasText: '没有匹配的时区' })).toBeVisible()
  await expect(page.getByRole('option')).toHaveCount(0)
  await search.press('Escape')
  await expect(search).toHaveAttribute('aria-expanded', 'false')
  await search.press('Tab')
  await expect(search).toHaveValue(/Asia\/Tokyo/)
  expect((await savedSettings(page)).timeZone).toBe('Asia/Tokyo')
  await search.fill('北京')
  await expect(page.getByRole('option', { name: /Asia\/Shanghai/ })).toBeVisible()
  await search.press('Tab')
  await expect(search).toHaveValue(/Asia\/Tokyo/)
  expect((await savedSettings(page)).timeZone).toBe('Asia/Tokyo')
})

test('保留未列于 supportedValuesOf 的合法 IANA 设置', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('qw-md3-design', JSON.stringify({ timeZone: 'Etc/GMT+3' })))
  await page.goto('/?page=display')
  const search = page.getByRole('combobox', { name: '时区', exact: true })
  await expect(search).toHaveValue('Etc/GMT+3')
  await search.fill('Etc/GMT+3')
  await page.getByRole('option', { name: 'Etc/GMT+3', exact: true }).click()
  expect((await savedSettings(page)).timeZone).toBe('Etc/GMT+3')
})

test('Intl 时区枚举不可用时仍可搜索常用城市', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(Intl, 'supportedValuesOf', { value: undefined, configurable: true }))
  await page.goto('/?page=display')
  const search = page.getByRole('combobox', { name: '时区', exact: true })
  await search.fill('北京')
  await page.getByRole('option', { name: /Asia\/Shanghai/ }).click()
  await expect.poll(async () => (await savedSettings(page)).timeZone).toBe('Asia/Shanghai')
})

test('显示控件保持可访问标签、48px 操作目标且无横向溢出', async ({ page }) => {
  await page.goto('/?page=display')
  const picker = page.getByRole('combobox', { name: '主色', exact: true })
  await expect(picker).toBeVisible()
  const pickerBounds = await picker.boundingBox()
  expect(pickerBounds!.height).toBeGreaterThanOrEqual(48)
  await page.locator('.ds-page-transition').evaluate(async element => { await Promise.allSettled(element.getAnimations().map(animation => animation.finished)) })
  await picker.click()
  const options = page.getByRole('option')
  await expect(options).toHaveCount(12)
  expect(await options.evaluateAll(items => Math.min(...items.map(item => (item as HTMLElement).offsetHeight)))).toBeGreaterThanOrEqual(48)
  await page.keyboard.press('Escape')
  await expect(picker).toBeFocused()
  const result = await new AxeBuilder({ page }).include('.ds-color-control').include('.MuiAutocomplete-root').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  expect(result.violations).toEqual([])
  await page.getByRole('combobox', { name: '时区', exact: true }).fill('America/Argentina')
  await expect(page.getByRole('listbox')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
})
