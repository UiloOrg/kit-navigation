import { expect, test } from '@playwright/test';
import { captureStep } from '@uilo/test-utils/playwright';

test('导航核心：解析、策略、位置、事件、劫持与透传参数', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');
  await expect(page.locator('#lab-title')).toBeVisible();
  await captureStep(page, testInfo, '01-entry', { selector: '#lab-title', kind: 'focus' });

  const checks: [string, string][] = [
    ['resolve', 'repeat=a,b,c'],
    ['socket', 'assign=true'],
    ['router', 'push=im:7'],
    ['location', 'prevent=true'],
    ['hijack', 'pushed=2'],
    ['vue', 'location=42'],
    ['through', 'query=inviteCode:abc'],
  ];

  for (const [id, expected] of checks) {
    await page.locator(`#run-${id}`).click();
    const output = page.locator(`#result-${id}`);
    await expect(output).toHaveAttribute('data-state', 'ready');
    await expect(output).toContainText(expected);
    await expect(output).not.toContainText('ERROR:');
  }

  await captureStep(page, testInfo, '02-result', { selector: '#result-through', kind: 'after' });
  expect(errors).toEqual([]);
});
