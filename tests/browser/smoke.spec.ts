import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
test('scaffold loads and has no detectable accessibility violations', async ({page})=>{await page.goto('/');await expect(page.getByRole('heading',{name:'Hell Descent'})).toBeVisible();await expect(page.getByRole('status')).toContainText('Renderer library ready');expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);});
