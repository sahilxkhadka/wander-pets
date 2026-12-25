// The page of the VS Code extension where somebody makes a dog. The painter behind it is the real one.
import { expect } from '@playwright/test';
import { startFrom, toCode } from '../packages/engine/src/dogs/own.js';
import { expectNoFlaws } from './lib/flaws.js';
import { test } from './lib/maker.js';

const bruno = { ...startFrom('rusty'), name: 'Bruno', coat: 'gold', ears: 'up', id: 'own-bruno' };
const mausi = { ...startFrom('shadow'), name: 'Mausi', coat: 'grey', id: 'own-mausi' };

test.use({ viewport: { width: 1100, height: 900 } });

test('the picture follows every change', async ({ maker, page }) => {
  await maker.open();
  await expect.poll(() => maker.look(), { timeout: 20_000 }).not.toBeNull();
  const bodhi = await maker.look();
  expect(bodhi.share).toBeGreaterThan(0.1);
  await expect
    .poll(async () => (await maker.look()).width, 'finer after a while')
    .toBeGreaterThan(bodhi.width);

  await maker.choose('Coat colour', 'Black');
  await expect.poll(async () => (await maker.look()).bright).toBeLessThan(bodhi.bright - 20);
  await maker.choose('Markings', 'Plain');
  await expect.poll(async () => (await maker.look()).bright).toBeLessThan(60);
  await page.getByRole('slider', { name: 'Size, small to large' }).fill('-100');
  await expect.poll(async () => (await maker.look()).share).toBeLessThan(bodhi.share * 0.85);
  await page.getByRole('radio', { name: 'Face' }).check({ force: true });
  await expect.poll(async () => (await maker.look()).share).toBeGreaterThan(bodhi.share);
});

test('a new dog gets a name and moves in', async ({ maker, page }) => {
  await maker.open();
  await maker.choose('Start from', 'Rusty');
  await maker.choose('Coat colour', 'Golden');
  await maker.choose('Ears', 'Upright');
  await page.getByRole('button', { name: 'Let it move in' }).click();
  const name = page.getByRole('textbox', { name: 'Name' });
  await expect(name, 'without a name it stays here').toBeFocused();
  expect((await maker.told()).some((message) => message.save)).toBe(false);
  await name.fill('  Bruno ');
  await name.press('Enter');
  const { id, ...look } = await maker.hears('save');
  expect(id).toBeNull();
  expect({ ...look, id: bruno.id }).toEqual(bruno);

  // the extension keeps it, and lets it be painted
  const kennel = { dogs: [bruno], lives: bruno.id };
  await maker.tell({ ...kennel, painting: { id: bruno.id, share: 0.431 } });
  await expect(page.getByRole('heading', { name: 'Change Bruno' })).toBeVisible();
  await expect(page.getByRole('status')).toContainText('Bruno is learning all tricks: 43%');
  await expect(page.getByRole('progressbar')).toBeVisible();
  await maker.tell(kennel);
  await expect(page.getByRole('status')).toHaveText('Bruno lives in your side bar now.');
  await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled();

  await maker.choose('Collar', 'Blue');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect.poll(() => maker.hears('save')).toMatchObject({ id: bruno.id, collar: 'blue' });
});

test('the list shows all dogs with their faces', async ({ maker, page }) => {
  await maker.open({ kennel: { dogs: [bruno, mausi], lives: mausi.id } });
  const list = page.getByRole('region', { name: 'Your dogs' });
  await expect(list.getByRole('button', { name: 'Mausi lives in the side bar' })).toBeVisible();
  await list.getByRole('button', { name: 'Bruno' }).click();
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Bruno');
  await page.getByRole('button', { name: 'Let Bruno move in' }).click();
  expect(await maker.hears('save')).toMatchObject({ id: bruno.id });
  await page.getByRole('button', { name: 'Remove Bruno' }).click();
  expect(await maker.hears('remove')).toBe(bruno.id);

  const faces = async () => (await maker.told()).filter(({ face }) => face);
  await expect.poll(faces, { timeout: 20_000 }).toHaveLength(2);
  const [one, other] = await faces();
  expect([one.of, other.of]).toEqual([bruno.id, mausi.id]);
  expect(one.face).toMatch(/^data:image\/webp;base64,/);
  expect(one.face.length).toBeLessThan(10_000);
  await maker.tell({ dogs: [{ ...bruno, face: one.face }, mausi], lives: mausi.id });
  await expect(list.getByRole('img').or(list.locator('img')).first()).toHaveAttribute(
    'src',
    one.face,
  );
  await list.getByRole('button', { name: 'New dog' }).click();
  await expect(page.getByRole('heading', { name: 'Make your own dog' })).toBeVisible();
});

test('a dog can be passed on with a share code', async ({ maker, page }) => {
  await maker.open({ kept: { draft: { ...mausi, id: null } } });
  const name = page.getByRole('textbox', { name: 'Name' });
  await expect(name, 'the draft of the last time').toHaveValue('Mausi');
  await page.getByRole('button', { name: 'Copy its share code' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  expect(await maker.hears('copy')).toBe(toCode(mausi));

  await page.getByRole('button', { name: 'Use a share code' }).click();
  const code = page.getByRole('textbox', { name: 'Share code' });
  await code.fill('wanderpets1:nonsense');
  await code.press('Enter');
  await expect(page.getByRole('alert')).toHaveText('There is no dog in this text.');
  await code.fill(`Look: https://example.org/#dog=${encodeURIComponent(toCode(bruno))} !`);
  await code.press('Enter');
  await expect(name).toHaveValue('Bruno');
  await expect(code).toBeHidden();
  const ears = page.getByRole('group', { name: 'Ears' });
  await expect(ears.getByRole('radio', { name: 'Upright' })).toBeChecked();
  expect(await page.evaluate(() => window.kept.draft)).toMatchObject({ name: 'Bruno', id: null });
});

for (const theme of ['dark', 'light', 'contrast']) {
  test(`everything fits and can be read, ${theme}`, async ({ maker, page }) => {
    const painting = { id: bruno.id, share: 0.5 };
    const kennel = { dogs: [bruno, mausi], lives: bruno.id, painting };
    await maker.open({ theme, kept: { draft: bruno }, kennel });
    await page.getByRole('button', { name: 'Use a share code' }).click();
    await expect.poll(() => maker.look(), { timeout: 20_000 }).not.toBeNull();
    for (const width of [1600, 1100, 700, 420, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await expectNoFlaws(page, `${width} wide`, { target: 26, text: 12 });
    }
  });
}
