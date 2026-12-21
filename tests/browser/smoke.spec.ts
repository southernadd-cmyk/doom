import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
test('showcase loads with accessible scene description and renderer', async ({page})=>{
 await page.goto('/');
 await expect(page.getByRole('heading',{name:'Hell Descent'})).toBeVisible();
 await expect(page.getByRole('status')).toContainText('Renderer library ready');
 await expect(page.locator('#viewport canvas')).toBeVisible();
 await expect(page.getByRole('img',{name:/industrial corridor/})).toBeVisible();
 expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
});
