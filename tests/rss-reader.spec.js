const { test, expect } = require('@playwright/test');

test('RSS Reader loads and shows UI', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByText('RSS Reader')).toBeVisible();
  await expect(page.getByText('主流媒体')).toBeVisible();
  await expect(page.getByRole('button', { name: '导入本地 OPML 示例' })).toBeVisible();

  await page.getByRole('button', { name: '导入本地 OPML 示例' }).click();
  await page.waitForTimeout(1000);

  await expect(page.getByRole('heading', { name: '已导入订阅' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '时间轴' })).toBeVisible();
});
