import { expect, type Page } from '@playwright/test'

export async function addTask(page: Page, title: string, date = '2026-11-27', time = '18:00') {
  await page.getByRole('button', { name: '添加事项', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '手动添加事项' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('textbox', { name: '事项名称' }).fill(title)
  await dialog.getByRole('textbox', { name: '消息原文' }).fill(`用于测试的原文：${title}`)
  await dialog.getByRole('button', { name: '截止', exact: true }).click()
  await dialog.getByLabel(/^日期/).fill(date)
  await dialog.getByLabel(/^截止时间/).fill(time)
  await dialog.getByRole('button', { name: '添加事项', exact: true }).click()
  await expect(dialog).toBeHidden()
}

export async function seedTwoTasks(page: Page) {
  await addTask(page, '测试事项甲', '2026-11-27', '10:00')
  await addTask(page, '测试事项乙', '2026-11-27', '11:00')
}

export async function seedTasks(page: Page, count: number) {
  for (let index = 1; index <= count; index += 1) {
    await addTask(page, `测试事项${index}`, '2026-11-27', `${String(9 + Math.floor(index / 60)).padStart(2, '0')}:${String(index % 60).padStart(2, '0')}`)
  }
}
