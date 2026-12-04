import { expect, test } from '@playwright/test'

test('周次旁的操作、空白日课单和点格编辑', async ({ page }) => {
  await page.goto('/?page=courses')
  const heading = page.getByRole('heading', { name: '第 13 周', exact: true })
  const weekActions = page.locator('.ds-course-week-actions').filter({ has: heading })
  const importButton = weekActions.getByRole('button', { name: /课表导入/ })
  const thisWeek = weekActions.getByRole('button', { name: '本周', exact: true })
  await expect(importButton).toBeDisabled()
  await expect(thisWeek).toBeDisabled()
  const centers = await weekActions.locator(':scope > *').evaluateAll(elements => elements.map(element => {
    const bounds = element.getBoundingClientRect()
    return bounds.top + bounds.height / 2
  }))
  expect(Math.max(...centers) - Math.min(...centers)).toBeLessThan(2)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
  await expect(page.getByText('点击空格添加课程，点击课程编辑。')).toHaveCount(0)
  await page.getByRole('button', { name: '下一周', exact: true }).click()
  await expect(page.getByRole('heading', { name: '第 14 周', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '本周', exact: true }).click()
  await expect(heading).toBeVisible()

  const dayView = page.getByRole('button', { name: '日课单', exact: true })
  await dayView.click()
  await expect(page.getByText('当天没有课程')).toBeVisible()
  await expect(page.getByText(/0\s*门课程/)).toHaveCount(0)

  await page.getByRole('button', { name: '周视图', exact: true }).click()
  await page.getByRole('button', { name: '周五第 1 节，添加课程', exact: true }).click()
  await page.getByLabel('课程名称').fill('设计基础')
  await page.getByRole('button', { name: '保存课程' }).click()
  await dayView.click()
  await expect(page.getByText('1 门课程', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '编辑课程：设计基础', exact: true }).click()
  await expect(page.getByRole('dialog', { name: '编辑课程', exact: true })).toBeVisible()
  await page.getByLabel('课程名称').fill('设计基础 II')
  await page.getByRole('button', { name: '保存课程' }).click()
  await expect(page.getByRole('button', { name: '编辑课程：设计基础 II', exact: true })).toBeVisible()
})
