import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'

const runtimeErrors = new WeakMap<Page, string[]>()
const navigationLabels = ['今天', '课表', '事项', '消息接入', '提醒', '显示', '数据'] as const
type NavigationLabel = typeof navigationLabels[number]

function action(container: Locator, label: string) {
  const name = label === '事项' ? /^(?:\d+\+?\s*)?事项$/ : label
  return container.getByRole('button', { name, exact: true }).or(container.getByRole('link', { name, exact: true }))
}

async function navigate(page: Page, label: NavigationLabel) {
  const navigation = page.locator('.ds-glass-nav')
  await expect(navigation).toBeVisible()
  const direct = action(navigation, label)
  if (await direct.isVisible()) {
    await direct.click()
  } else {
    await action(navigation, '更多').click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await action(dialog, label).click()
    await expect(dialog).toBeHidden()
  }
  await expect(page.getByRole('main')).toBeVisible()
}

async function expectNoOverflow(page: Page) {
  await expect.poll(() => page.evaluate(() => {
    const viewport = document.documentElement.clientWidth
    return Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - viewport
  }), { message: '页面不得产生横向溢出（允许 1px 取整误差）' }).toBeLessThanOrEqual(1)
  const offenders = await page.locator('.ds-app').evaluate((root) => [...root.querySelectorAll<HTMLElement>('*')]
    .filter((element) => {
      const bounds = element.getBoundingClientRect()
      const style = getComputedStyle(element)
      const scrollRegion = element.closest<HTMLElement>('.ds-course-table-wrap[role="region"][tabindex="0"]')
      if (scrollRegion && element !== scrollRegion) {
        const regionBounds = scrollRegion.getBoundingClientRect()
        const overflow = getComputedStyle(scrollRegion).overflowX
        if ((overflow === 'auto' || overflow === 'scroll') && scrollRegion.getAttribute('aria-label')?.trim()
          && regionBounds.width > 0 && regionBounds.left >= -1
          && regionBounds.right <= document.documentElement.clientWidth + 1) return false
      }
      return bounds.width > 0 && bounds.height > 0 && style.position !== 'fixed' && style.visibility !== 'hidden'
        && style.display !== 'none' && (bounds.left < -1 || bounds.right > document.documentElement.clientWidth + 1)
        && !element.closest('[aria-hidden="true"]')
    }).map((element) => `${element.tagName}.${element.className}`).slice(0, 12))
  expect(offenders, '不能仅通过 overflow-x:hidden 掩盖宽度错误').toEqual([])
}

async function expectAccessible(page: Page) {
  const duplicateIds = await page.locator('[id]').evaluateAll(elements => {
    const ids = elements.map(element => element.id).filter(Boolean)
    return [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))]
  })
  expect(duplicateIds, '可访问标题与表单关联不得使用重复 ID').toEqual([])
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(results.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    nodes: violation.nodes.map((node) => ({ target: node.target, summary: node.failureSummary })),
  }))).toEqual([])
}

async function expandTheme(page: Page) {
  const accordion = page.getByRole('button', { name: /主题与配色/ })
  await expect(accordion).toBeVisible()
  if (await accordion.getAttribute('aria-expanded') !== 'true') await accordion.click()
  await expect(accordion).toHaveAttribute('aria-expanded', 'true')
}

async function sliderValue(slider: Locator) {
  return slider.evaluate((element) => Number(element.getAttribute('aria-valuenow') ?? (element as HTMLInputElement).value))
}

function sharedCards(page: Page) {
  return page.getByRole('main').locator('.ds-surface, .MuiAccordion-root, .ds-timeline-item')
}

async function expectMaterialCards(page: Page) {
  await expect(page.locator('.ds-glass-card')).toHaveCount(0)
  await expect.poll(() => page.locator('.ds-glass-layer, .ds-glass-optics, .glass').evaluateAll(elements => elements
    .filter(element => !element.closest('.ds-glass-nav')).map(element => element.className)), {
    message: '光学层仅限导航，Surface、Section 和时间线卡片不得挂载玻璃子树',
  }).toEqual([])
  await expectMaterialSurface(sharedCards(page))
}

async function expectNoBackdrop(surfaces: Locator) {
  await expect.poll(() => surfaces.evaluateAll((elements) => elements.every(element => {
    return [element, ...element.querySelectorAll('*')].flatMap((target) => [undefined, '::before', '::after'].flatMap((pseudo) => {
      const style = getComputedStyle(target, pseudo)
      return [style.getPropertyValue('backdrop-filter'), style.getPropertyValue('-webkit-backdrop-filter'),
        /\bblur\s*\(/i.test(style.filter) ? style.filter : 'none']
    })).every((value) => !value.trim() || value.trim() === 'none')
  })), { message: '实底表面及其子树、伪元素均不得保留 backdrop 或 blur' }).toBe(true)
}

async function expectStaticGlass(surfaces: Locator) {
  await expect.poll(() => surfaces.evaluateAll(elements => elements.length > 0 && elements.every(element => {
    const style = getComputedStyle(element)
    return [style.getPropertyValue('backdrop-filter'), style.getPropertyValue('-webkit-backdrop-filter')]
      .some(value => /blur\(/.test(value))
  })), { message: '玻璃表面自身必须保留静态 CSS 磨砂' }).toBe(true)
}

async function expectMaterialSurface(surfaces: Locator) {
  await expect(surfaces.first()).toBeVisible()
  await expect(surfaces.locator('.ds-glass-card, .ds-glass-layer, .ds-glass-optics, .glass, .is-glass')).toHaveCount(0)
  await expect.poll(() => surfaces.evaluateAll(elements => elements.every(element => {
    if (element.matches('.ds-glass-card, .ds-glass-layer, .ds-glass-optics, .glass, .is-glass')) return false
    const style = getComputedStyle(element)
    if (Number(style.opacity) !== 1) return false
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    const context = canvas.getContext('2d')!
    context.fillStyle = style.backgroundColor
    context.fillRect(0, 0, 1, 1)
    return context.getImageData(0, 0, 1, 1).data[3] === 255
  })), { message: 'Surface、Section、时间线、课程按钮和 Dialog 必须保持不透明的 Material 背景' }).toBe(true)
  await expectNoBackdrop(surfaces)
}

async function expectSolidNavigation(page: Page) {
  const navigation = page.locator('.ds-glass-nav')
  await expect(navigation).toBeVisible()
  await expect(navigation).toHaveClass(/\bis-solid\b/)
  await expect(navigation).not.toHaveClass(/\bis-glass\b/)
  await expect(navigation.locator('.ds-glass-layer, .ds-glass-optics')).toHaveCount(0)
  await expectNoBackdrop(navigation)
}

test.beforeEach(async ({ page }) => {
  const errors: string[] = []
  runtimeErrors.set(page, errors)
  page.on('pageerror', (error) => errors.push(error.message))
})

test.afterEach(async ({ page }) => {
  expect(runtimeErrors.get(page) ?? [], '页面不应抛出未捕获异常').toEqual([])
})

test('首页默认今天，仅导航使用玻璃，日程保持不透明 Material 与真实事项交互', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.ds-app')).toBeVisible()
  await expect(page.locator('[data-ui-version="md3"]')).toBeVisible()
  await expect(page.getByTestId('date-display')).toContainText(/11\s*\/\s*27/)
  await expect(page.getByRole('main').getByText(/实验三|Demo|图书到期/).first()).toBeVisible()
  await expect(page.locator('.ds-app .MuiButtonBase-root').first()).toBeVisible()
  for (const selector of ['.ds-weather-card', '.ds-date-card', '.ds-priority', '.ds-calendar-panel']) {
    await expect(page.locator(selector)).toBeVisible()
    await expectMaterialSurface(page.locator(selector))
  }
  const timeline = page.locator('.ds-timeline-item')
  await expect(timeline.first()).toBeVisible()
  await expect.poll(() => timeline.evaluateAll(elements => elements.every(element => element.tagName === 'LI'
    && element.classList.contains('ds-surface')))).toBe(true)
  await expectMaterialCards(page)
  await expectStaticGlass(page.locator('.ds-glass-nav'))
  await expectNoOverflow(page)
  await expectAccessible(page)
})

test('导航数量正确，手机底栏点击目标至少 48px', async ({ page }) => {
  await page.goto('/')
  const navigation = page.locator('.ds-glass-nav')
  const mobile = (page.viewportSize()?.width ?? 1280) <= 390
  const labels = mobile ? ['今天', '课表', '事项', '提醒', '更多'] : [...navigationLabels]
  const visibleActions = navigation.getByRole('button').or(navigation.getByRole('link'))
  await expect(visibleActions).toHaveCount(labels.length)
  for (const label of labels) {
    const item = action(navigation, label)
    await expect(item).toBeVisible()
    if (mobile) {
      const bounds = await item.boundingBox()
      expect(bounds?.width ?? 0).toBeGreaterThanOrEqual(47.5)
      expect(bounds?.height ?? 0).toBeGreaterThanOrEqual(47.5)
    }
  }
  const tasksNavigation = action(navigation, '事项')
  await expect(tasksNavigation).toHaveAccessibleDescription('8 件待处理事项')
  const pendingBadge = tasksNavigation.locator('.MuiBadge-badge')
  await expect(pendingBadge).toBeVisible()
  await expect(pendingBadge).toHaveText('8')
  if (mobile) {
    await action(navigation, '更多').click()
    const dialog = page.getByRole('dialog')
    for (const label of ['消息接入', '显示', '数据']) await expect(action(dialog, label)).toBeVisible()
    await expectMaterialSurface(dialog)
    await expectAccessible(page)
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(action(navigation, '更多')).toBeFocused()
  }
})

test('切换日期后再次点击今天重置，日历弹窗可访问', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '前一天', exact: true }).click()
  await expect(page.getByTestId('date-display')).toHaveText('11/26')
  await action(page.locator('.ds-glass-nav'), '今天').click()
  await expect(page.getByTestId('date-display')).toHaveText('11/27')
  const trigger = page.getByRole('button', { name: '展开日历', exact: true })
  await trigger.click()
  const dialog = page.getByRole('dialog', { name: '选择日程日期' })
  await expect(dialog).toBeVisible()
  await expect.poll(() => dialog.evaluate((element) => element.getAnimations({ subtree: true }).filter(animation => animation.playState === 'running').length)).toBe(0)
  await expectMaterialSurface(dialog)
  await expectAccessible(page)
  await dialog.getByLabel('选择日期', { exact: true }).fill('2026-12-01')
  await expect(dialog).toBeHidden()
  await expect(page.getByTestId('date-display')).toHaveText('12/1')
  await expect(trigger).toBeFocused()
})

test('周课表仅在容器内部横滚，课程详情可访问', async ({ page }) => {
  await page.goto('/?page=courses')
  await expectMaterialCards(page)
  await expectMaterialSurface(page.locator('.ds-course-card'))
  await page.getByRole('button', { name: '周视图', exact: true }).click()
  const table = page.getByRole('region', { name: '周课表，可左右滚动' })
  await expect(table).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
  const bounds = await table.boundingBox()
  expect(bounds).not.toBeNull()
  expect(bounds!.x).toBeGreaterThanOrEqual(0)
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1)
  await expectNoOverflow(page)
  await expectMaterialSurface(table.locator('.ds-course-card'))
  await table.getByRole('button', { name: '数据结构 14:00–15:35 教四 · A203', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '数据结构', exact: true })
  await expect(dialog).toBeVisible()
  await expectMaterialSurface(dialog)
  await expectAccessible(page)
})

for (const mode of [{ label: '浅色', scheme: 'light' }, { label: '深色', scheme: 'dark' }]) {
  test(`本机壁纸可刷新恢复，${mode.label}主题下 Material 卡片不透明、可访问且无溢出`, async ({ page }) => {
    await page.goto('/?page=display')
    await page.getByLabel('从相册 / 文件导入', { exact: true }).setInputFiles({
      name: 'acceptance.png', mimeType: 'image/png',
      buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD1sAAAAASUVORK5CYII=', 'base64'),
    })
    const backdrop = page.locator('.ds-wallpaper-backdrop')
    await expect(backdrop).toHaveAttribute('data-wallpaper-mode', 'custom')
    await expect(page.getByRole('status').filter({ hasText: '壁纸已保存到本机' })).toBeVisible()
    await page.reload()
    await expect(backdrop).toHaveAttribute('data-wallpaper-mode', 'custom')
    await expect(backdrop).toHaveAttribute('style', /blob:/)
    await expandTheme(page)
    await page.getByRole('group', { name: '外观', exact: true }).getByRole('button', { name: mode.label, exact: true }).click()
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toContain(mode.scheme)
    await expectMaterialCards(page)
    await expectNoOverflow(page)
    await expectAccessible(page)
    await navigate(page, '今天')
    await expect(backdrop).toHaveAttribute('data-wallpaper-mode', 'custom')
    await expectMaterialCards(page)
    await expectNoOverflow(page)
    await expectAccessible(page)
  })
}

test('JSON导出包含原始事项和状态而非云端备份', async ({ page }) => {
  await page.goto('/?page=data')
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出 JSON', exact: true }).click()
  const download = await downloadPromise
  const downloadedPath = await download.path()
  expect(downloadedPath).not.toBeNull()
  const exported = JSON.parse(await readFile(downloadedPath!, 'utf8'))
  expect(exported.tasks).toHaveLength(8)
  expect(exported.tasks[0].original).toBeTruthy()
  expect(exported.done).toEqual([])
  expect(exported.archived).toEqual([])
})

const contentExpectations: Record<NavigationLabel, RegExp> = {
  今天: /实验三|Demo|图书到期/,
  课表: /数据结构|高等数学|大学英语/,
  事项: /实验三报告/,
  消息接入: /课程群|微信|导入|连接/,
  提醒: /本机规则|事项提醒|每日摘要/,
  显示: /主题|透明度/,
  数据: /导出|导入|备份|本地/,
}

for (const label of navigationLabels) {
  test(`${label}页面有内容、可访问且无横向溢出`, async ({ page }) => {
    await page.goto('/')
    await navigate(page, label)
    const main = page.getByRole('main')
    await expect(main.getByRole('heading').first()).toBeVisible()
    await expect(main).toContainText(contentExpectations[label])
    await expectMaterialCards(page)
    if (label === '课表') await expect(main.locator('.ds-course-surface')).toBeVisible()
    if (label === '事项') await expect(main.locator('.ds-task-card').first()).toBeVisible()
    if (label === '数据') await expect(main.locator('.ds-stat').first()).toBeVisible()
    if (label === '显示') await expect(main.locator('.MuiAccordion-root').first()).toBeVisible()
    if (label === '提醒') {
      await expect(main.getByLabel('开启事项提醒', { exact: true })).toBeChecked()
      await expect(main.getByLabel('提前 30 分钟', { exact: true })).toBeChecked()
      await expect(main.getByLabel('开启每日摘要规则', { exact: true })).toBeChecked()
      await expect(main.getByLabel('摘要时间（本机时区）', { exact: true })).toHaveValue('08:00')
      await expect(main.getByLabel('开启免打扰', { exact: true })).toBeChecked()
      await expect(main.getByLabel('免打扰开始时间', { exact: true })).toHaveValue('23:00')
      await expect(main.getByLabel('免打扰结束时间', { exact: true })).toHaveValue('07:00')
    }
    await expectNoOverflow(page)
    await expectAccessible(page)
  })
}

test('事项状态可切换并具有可读选中状态', async ({ page }) => {
  await page.goto('/')
  await navigate(page, '事项')
  const group = page.getByRole('group', { name: '事项状态', exact: true })
  await expect(group).toBeVisible()
  const completed = group.getByRole('button', { name: /已完成/ }).or(group.getByRole('radio', { name: /已完成/ })).or(group.getByRole('tab', { name: /已完成/ }))
  await completed.click()
  await expect.poll(() => completed.evaluate((element) => element.getAttribute('aria-pressed') ?? element.getAttribute('aria-selected') ?? element.getAttribute('aria-checked'))).toBe('true')
  await expect(page.getByRole('main').getByText(/实验三报告/)).toBeHidden()
  const pending = group.getByRole('button', { name: /待办|待处理|未完成|进行中/ }).or(group.getByRole('radio', { name: /待办|待处理|未完成|进行中/ })).or(group.getByRole('tab', { name: /待办|待处理|未完成|进行中/ }))
  await pending.click()
  await expect(page.getByRole('main').getByText(/实验三报告/).first()).toBeVisible()
})

for (const operation of ['归档', '标记完成'] as const) {
  test(`事项详情${operation}后移除原触发按钮并将焦点交回主区`, async ({ page }) => {
    await page.goto('/?page=tasks')
    const main = page.getByRole('main')
    const title = '实验三报告提交时间调整'
    const trigger = main.getByRole('button', { name: title, exact: true })
    await expect(trigger).toBeVisible()
    await trigger.focus()
    await expect(trigger).toBeFocused()
    await trigger.click()
    const detail = page.getByRole('dialog', { name: title })
    await expect(detail).toBeVisible()
    await detail.getByRole('button', { name: operation, exact: true }).click()
    await expect(detail).toBeHidden()
    await expect(trigger).toHaveCount(0)
    await expect(main).toBeFocused()
  })
}

test('手动事项可添加、完成、归档、恢复，并保留完成状态', async ({ page }) => {
  await page.goto('/?page=tasks')
  const main = page.getByRole('main')
  const title = '验收专用手动事项'
  await main.getByRole('button', { name: '添加事项', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '手动添加事项' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('textbox', { name: '事项名称' }).fill(title)
  await dialog.getByRole('textbox', { name: '消息原文' }).fill('用于验收状态流转，不引用 legacy 数据。')
  await dialog.getByLabel('日期', { exact: true }).fill('2026-11-27')
  await dialog.getByLabel('时间', { exact: true }).fill('18:00')
  await dialog.getByRole('button', { name: '添加事项', exact: true }).click()
  await expect(dialog).toBeHidden()
  const task = main.getByRole('button', { name: title, exact: true })
  await expect(task).toBeVisible()
  await main.getByRole('button', { name: `完成：${title}`, exact: true }).click()
  await expect(task).toBeHidden()
  const status = page.getByRole('group', { name: '事项状态', exact: true })
  await status.getByRole('button', { name: /已完成/ }).click()
  await expect(task).toBeVisible()
  await task.click()
  const detail = page.getByRole('dialog', { name: title })
  await expect(detail).toContainText('用于验收状态流转')
  await detail.getByRole('button', { name: '归档', exact: true }).click()
  await expect(detail).toBeHidden()
  await expect(task).toBeHidden()
  await navigate(page, '数据')
  await main.getByRole('button', { name: `恢复 ${title}`, exact: true }).click()
  await expect(main.getByRole('button', { name: `恢复 ${title}`, exact: true })).toBeHidden()
  await navigate(page, '事项')
  await status.getByRole('button', { name: /已完成/ }).click()
  await expect(task).toBeVisible()
  await main.getByRole('button', { name: `恢复待办：${title}`, exact: true }).click()
  await expect(task).toBeHidden()
  await status.getByRole('button', { name: /待办/ }).click()
  await expect(task).toBeVisible()
  await expectNoOverflow(page)
  await expectAccessible(page)
})

test('添加 Dialog 键盘焦点受控，Escape 返回触发按钮', async ({ page }) => {
  await page.goto('/?page=tasks')
  const trigger = page.getByRole('main').getByRole('button', { name: '添加事项', exact: true })
  await trigger.click()
  const dialog = page.getByRole('dialog', { name: '手动添加事项' })
  await expect(dialog.getByRole('textbox', { name: '事项名称' })).toBeFocused()
  await expectMaterialSurface(dialog)
  await page.keyboard.press('Shift+Tab')
  await expect.poll(() => dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true)
  await expectAccessible(page)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()
})

test('显示 Accordion 和透明度支持键盘，仅导航响应透明度，卡片保持不透明 Material', async ({ page }) => {
  await page.goto('/')
  await navigate(page, '显示')
  await expandTheme(page)
  const accordion = page.getByRole('button', { name: /主题与配色/ })
  await accordion.focus()
  await page.keyboard.press('Enter')
  await expect(accordion).toHaveAttribute('aria-expanded', 'false')
  await page.keyboard.press('Enter')
  await expect(accordion).toHaveAttribute('aria-expanded', 'true')
  const slider = page.getByRole('slider', { name: /透明度/ })
  await expect(slider).toBeVisible()
  const currentValue = () => slider.evaluate((element) => element.getAttribute('aria-valuenow') ?? (element as HTMLInputElement).value)
  const before = await currentValue()
  const cardBackgrounds = () => sharedCards(page).evaluateAll(elements => elements.map(element => getComputedStyle(element).backgroundColor))
  const navigationAlpha = () => page.locator('.ds-glass-nav').evaluate(element => getComputedStyle(element).getPropertyValue('--ds-glass-alpha').trim())
  await expectMaterialCards(page)
  const beforeCards = await cardBackgrounds()
  const beforeNavigation = await navigationAlpha()
  expect(beforeNavigation).not.toBe('')
  await slider.focus()
  await page.keyboard.press(Number(before) > 50 ? 'ArrowLeft' : 'ArrowRight')
  await expect.poll(currentValue).not.toBe(before)
  await expect.poll(navigationAlpha).not.toBe(beforeNavigation)
  await expectMaterialCards(page)
  await expect.poll(cardBackgrounds).toEqual(beforeCards)
  await expect(page.getByRole('main')).toContainText(/系统.*时区|时区.*系统|跟随系统/)
  await expectNoOverflow(page)
  await expectAccessible(page)
})

for (const transparency of [0, 1, 50, 100]) {
  test(`透明度 ${transparency} 下 Surface、Section 和时间线始终保持不透明 Material`, async ({ page }) => {
    await page.addInitScript((value) => {
      localStorage.setItem('qw-md3-design', JSON.stringify({ transparency: value }))
    }, transparency)
    await page.goto('/')
    await expect(page.locator('.ds-timeline-item').first()).toBeVisible()
    await expectMaterialCards(page)
    if (transparency === 0) await expectSolidNavigation(page)
    else await expectStaticGlass(page.locator('.ds-glass-nav'))
    await navigate(page, '显示')
    await expandTheme(page)
    await expect.poll(() => sliderValue(page.getByRole('slider', { name: /透明度/ }))).toBe(transparency)
    await expectMaterialCards(page)
    await expectNoOverflow(page)
  })
}

test('透明度 0/1/100 仅切换导航玻璃，卡片始终不透明且原值可持久化', async ({ page }) => {
  await page.goto('/?page=display')
  const slider = page.getByRole('slider', { name: /透明度/ })
  await expect(slider).toBeVisible()
  const original = await sliderValue(slider)
  expect(original).toBeGreaterThan(0)
  await expectMaterialCards(page)
  const cardBackgrounds = () => sharedCards(page).evaluateAll(elements => elements.map(element => getComputedStyle(element).backgroundColor))
  const originalBackgrounds = await cardBackgrounds()
  await slider.focus()
  await page.keyboard.press('Home')
  await expect.poll(() => sliderValue(slider)).toBe(0)
  const savedTransparency = () => page.evaluate(() => JSON.parse(localStorage.getItem('qw-md3-design') ?? 'null')?.transparency)
  await expect.poll(savedTransparency).toBe(0)
  await expectSolidNavigation(page)
  await expectMaterialCards(page)
  await expect.poll(cardBackgrounds).toEqual(originalBackgrounds)
  await page.reload()
  await expect.poll(() => sliderValue(slider)).toBe(0)
  await expectSolidNavigation(page)
  await expectMaterialCards(page)
  await expect.poll(cardBackgrounds).toEqual(originalBackgrounds)
  await slider.focus()
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => sliderValue(slider)).toBe(1)
  await expect.poll(savedTransparency).toBe(1)
  await expectMaterialCards(page)
  await expect.poll(cardBackgrounds).toEqual(originalBackgrounds)
  await expect(page.locator('.ds-glass-nav')).toHaveClass(/\bis-glass\b/)
  await expectStaticGlass(page.locator('.ds-glass-nav'))
  await slider.focus()
  await page.keyboard.press('End')
  await expect.poll(() => sliderValue(slider)).toBe(100)
  await expect.poll(savedTransparency).toBe(100)
  await expectMaterialCards(page)
  await expect.poll(cardBackgrounds).toEqual(originalBackgrounds)
  await expectStaticGlass(page.locator('.ds-glass-nav'))
  const distance = 100 - original
  for (let steps = 0; steps < Math.floor(distance / 10); steps += 1) await page.keyboard.press('PageDown')
  for (let steps = 0; steps < distance % 10; steps += 1) await page.keyboard.press('ArrowLeft')
  await expect.poll(() => sliderValue(slider)).toBe(original)
  await expect.poll(savedTransparency).toBe(original)
  await page.reload()
  await expect.poll(() => sliderValue(slider)).toBe(original)
  await expectMaterialCards(page)
  await expect.poll(cardBackgrounds).toEqual(originalBackgrounds)
  await expectNoOverflow(page)
})

test('显式暗色模式覆盖系统浅色且保持可访问性', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/?mode=dark')
  await expect(page.locator('.ds-app')).toBeVisible()
  await expect.poll(() => page.locator('.ds-app').evaluate((element) => {
    return getComputedStyle(element).colorScheme || getComputedStyle(document.documentElement).colorScheme
  })).toContain('dark')
  await expectNoOverflow(page)
  await expectAccessible(page)
})

test('glass=off 保留导航且所有页面卡片均无 backdrop blur', async ({ page }) => {
  await page.goto('/?glass=off')
  await expectSolidNavigation(page)
  await expectMaterialCards(page)
  for (const label of ['课表', '事项', '数据', '显示'] as const) {
    await navigate(page, label)
    await expectSolidNavigation(page)
    await expectMaterialCards(page)
    if (label === '课表') await expectAccessible(page)
  }
})

test('强制颜色模式使用实底导航和卡片且关闭透明度调节', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  await page.goto('/?page=display')
  await expectSolidNavigation(page)
  await expectMaterialCards(page)
  await expect(page.getByRole('slider', { name: /透明度/ })).toBeDisabled()
  await expect(page.getByRole('main')).toContainText('减少透明度')
  await expectNoOverflow(page)
})

test('支持 reduced-transparency 仿真时导航和卡片均实底', async ({ page, context }) => {
  const session = await context.newCDPSession(page)
  await session.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] })
  await page.goto('/?page=display')
  const supported = await page.evaluate(() => matchMedia('(prefers-reduced-transparency: reduce)').matches)
  test.skip(!supported, '当前 Chromium 不支持 prefers-reduced-transparency 仿真；强制颜色回退另有必跑测试。')
  await expectSolidNavigation(page)
  await expectMaterialCards(page)
  await expect(page.getByRole('slider', { name: /透明度/ })).toBeDisabled()
  await expectNoOverflow(page)
})

test('reduced-motion 下无光学层或长动画，仅导航保留静态磨砂，卡片为 Material', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('.ds-app')).toBeVisible()
  await expectMaterialCards(page)
  await expect(page.locator('.ds-glass-layer, .ds-glass-optics, .glass')).toHaveCount(0)
  await expectStaticGlass(page.locator('.ds-glass-nav'))
  await navigate(page, '显示')
  await expandTheme(page)
  await expectMaterialCards(page)
  await expect(page.locator('.ds-glass-layer, .ds-glass-optics, .glass')).toHaveCount(0)
  await expectStaticGlass(page.locator('.ds-glass-nav'))
  const animations = await page.evaluate(() => document.getAnimations().filter((animation) => {
    const timing = animation.effect?.getComputedTiming()
    return timing && (timing.iterations === Infinity || (typeof timing.duration === 'number' && timing.duration > 100))
  }).length)
  expect(animations).toBe(0)
  await expectNoOverflow(page)
})

test('旧版预览真实可用且没有被 SPA fallback 替代', async ({ page }) => {
  const response = await page.goto('/legacy.html')
  expect(response?.status()).toBe(200)
  await expect(page.locator('[data-ui-version="md3"]')).toHaveCount(0)
  await expect(page.locator('#root')).not.toBeEmpty()
  await expect.poll(async () => (await page.locator('body').innerText()).trim().length).toBeGreaterThan(40)
  await expect(page.locator('body')).toContainText(/通知|事项|课表|珞|Luotopia/i)
})
