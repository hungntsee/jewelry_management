import { test, expect } from '@playwright/test';

test('product actions menu supports keyboard navigation and opens inventory', async ({
  page,
  request,
}) => {
  const product = (await (await request.get('/api/products?limit=100')).json()).data.items.find(
    (item: { name: string }) => item.name === 'Luna Silver Ring',
  );
  await page.goto('/manage/products');
  const action = page.getByRole('button', { name: 'Actions for Luna Silver Ring', exact: true });
  await action.press('ArrowDown');
  const menu = page.getByRole('menu', { name: 'Actions for Luna Silver Ring', exact: true });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: 'Edit product', exact: true })).toBeFocused();
  await menu.getByRole('menuitem', { name: 'Edit product', exact: true }).press('ArrowDown');
  await expect(menu.getByRole('menuitem', { name: 'Manage stock', exact: true })).toBeFocused();
  await menu.getByRole('menuitem', { name: 'Manage stock', exact: true }).press('Escape');
  await expect(menu).toBeHidden();
  await expect(action).toBeFocused();
  await action.click();
  await menu.getByRole('menuitem', { name: 'Manage stock', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/manage/products/${product.id}/inventory$`));
  await expect(page.getByRole('heading', { name: 'Adjust stock', exact: true })).toBeVisible();
});
