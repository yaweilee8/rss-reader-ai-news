const { test, expect } = require('@playwright/test');

test('SignalDesk AI loads and shows the news workspace', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByText('SignalDesk AI')).toBeVisible();
  await expect(page.getByRole('heading', { name: '最近 7 天 AI 新闻信号' })).toBeVisible();
  await expect(page.getByRole('button', { name: '刷新信号' })).toBeVisible();

  await expect(page.getByText('Source Health')).toBeVisible();
  await expect(page.getByText('Category Mix')).toBeVisible();
  await expect(page.getByText('等待信号输入')).toBeVisible();
});
