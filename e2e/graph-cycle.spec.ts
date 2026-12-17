import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('the classroom search names the public curve class it matches', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('.');
  const exhibit = page.locator('#exhibit-4');
  await expect(exhibit.getByRole('button', { name: 'Find a vector matching Alice’s public curve' })).toBeVisible();
  await expect(exhibit.getByRole('img', { name: /one reproduces Alice’s public curve class/ })).toBeVisible();
  await expect(exhibit).toContainText('it is her literal secret only when');
  const { violations } = await new AxeBuilder({ page }).include('#exhibit-4')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(violations).toEqual([]);
});

test('the five-isogeny reports its image among rational codomain points', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('.');
  await page.getByRole('button', { name: 'Animate the map φ' }).click();
  const output = page.locator('#isogeny-output');
  await expect(output).toContainText('⟨K⟩ has 5 points');
  await expect(output).toContainText('#E₀ = 420, #E′ = 420');
  await expect(page.locator('#isogeny-image-count')).toContainText('84 of 420 codomain points');
  await expect(page.locator('#isogeny-image-count')).toContainText('including O');
  await expect(page.locator('#isogeny-image-count')).toContainText('Matches the prediction: 420 ÷ 5 = 84');
  await expect(page.getByRole('img', { name: /Isogeny animation of affine points over GF\(419\)/ })).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).include('#exhibit-1')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(violations).toEqual([]);
});

test('the graph labels identify shared j values without assigning a twist type', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('.');
  await expect(page.getByRole('img', { name: /isogeny graph of curves reachable.*forward 5- and 7-isogeny steps/ })).toBeVisible();
  const note = page.locator('#curve-class-note');
  await expect(note).toContainText('0 and 0′');
  await expect(note).toContainText('both have j = 52 and are distinct classes');
  await expect(note).toContainText('is isomorphic to the original curve');
  const { violations } = await new AxeBuilder({ page })
    .include('#curve-class-note')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(violations).toEqual([]);
});

test('the graph glossary distinguishes field isomorphism from the j label', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('.');
  const graph = page.locator('#exhibit-2');
  const isomorphism = graph.getByRole('button', { name: /^isomorphism\b/ });
  const invariant = graph.getByRole('button', { name: /^j-invariant\b/ });
  await isomorphism.press('Enter');
  await expect(isomorphism).toHaveAccessibleDescription(/invertible algebraic change of coordinates using this field/);
  const { violations } = await new AxeBuilder({ page }).include('#gloss-popover')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(violations).toEqual([]);

  await invariant.press('Enter');
  await expect(isomorphism).toHaveAttribute('aria-expanded', 'false');
  await expect(invariant).toHaveAccessibleDescription(/distinct classes can have the same j/);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('tooltip')).toBeHidden();
});

test('edited exponents leave the completed exchange visible with a draft notice', async ({ page }) => {
  await page.goto('.');
  await page.locator('#in-alice-a').fill('0');
  await page.locator('#in-alice-b').fill('0');
  await page.locator('#in-bob-a').fill('0');
  await page.locator('#in-bob-b').fill('0');
  const run = page.getByRole('button', { name: 'Run the exchange with these secrets' });
  await run.click();
  const summary = page.locator('#sidh-output');
  const draft = page.locator('#secret-draft');
  const initial = await summary.innerText();
  await expect(draft).toBeEmpty();
  await expect(summary.getByText('both parties agree', { exact: false })).toContainText('j = 0');
  await page.locator('#in-alice-a').fill('1');
  await expect(draft).toHaveAttribute('role', 'status');
  await expect(draft).toContainText('last completed exchange');
  expect(await summary.innerText()).toBe(initial);
  await run.click();
  await expect(draft).toBeEmpty();
  await expect(summary.locator('.kv').filter({ hasText: 'Alice secret' })).toContainText('[1, 0]');
});

test('agreement identifies zero-step choices and random exchanges', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('.');
  for (const id of ['in-alice-a', 'in-alice-b', 'in-bob-a', 'in-bob-b']) {
    await page.locator('#' + id).fill('0');
  }
  const run = page.getByRole('button', { name: 'Run the exchange with these secrets' });
  const result = page.locator('#sidh-output .result');
  await run.press('Enter');
  await expect(result).toContainText('No isogeny steps ran');
  await expect(result).toContainText('j = 0 (vertex 0)');

  await page.locator('#in-bob-b').fill('1');
  await run.press('Enter');
  await expect(result).toContainText('the other party’s public curve class');
  const bobVertex = await page.locator('#exchange-bob-public').textContent();
  expect(bobVertex).toContain(' → ');
  await expect(result).toContainText(`(vertex ${bobVertex?.split(' → ').at(-1)})`);

  await page.locator('#in-alice-a').fill('1');
  await run.press('Enter');
  await expect(result).toContainText('Both walks finish on the same curve-class vertex.');
  await expect(result).not.toContainText('identity action');
  await expect(page.getByRole('button', { name: 'Generate and animate a random exchange' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Randomise both and run exchange' })).toBeVisible();
  await expect((await new AxeBuilder({ page }).include('#exhibit-3')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations).toEqual([]);
});

test('reset reports the base curve and clears the earlier route comparison', async ({ page }) => {
  await page.goto('.');
  const output = page.locator('#graph-output');
  const reset = page.locator('#btn-reset-walk');
  const alice = page.getByRole('group', { name: 'Alice', exact: true });
  const bob = page.getByRole('group', { name: 'Bob', exact: true });
  await page.locator('#btn-step-a').press('Enter');
  await page.locator('#btn-step-b').press('Enter');
  await expect(output).toContainText('[1, 1]');
  await page.locator('#btn-commute').press('Enter');
  await expect(page.locator('#commute-output')).toContainText('Order does not matter');
  await reset.press('Enter');
  await expect(reset).toBeFocused();
  await expect(output).toContainText('[0, 0]');
  await expect(output).toContainText('0 ℓ-isogenies from E₀');
  await expect(output.locator('.kv').filter({ hasText: 'Current curve' })).toContainText('j = 0');
  await expect(page.locator('#commute-output')).toBeEmpty();
  await expect(alice.getByRole('spinbutton', { name: '5-isogenies' })).toBeVisible();
  await expect(bob.getByRole('spinbutton', { name: '5-isogenies' })).toBeVisible();
  const scan = await new AxeBuilder({ page }).include('#graph-output').include('.secret-picker')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(scan.violations).toEqual([]);
});

test('the classroom walks return to the base vertex at their cycle lengths', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('.');
  const output = page.locator('#graph-output');
  const currentVertex = async () => {
    const text = await output.innerText();
    return /vertex ([^)]+)\)/.exec(text)?.[1];
  };
  for (const [buttonId, length] of [['btn-step-a', 9], ['btn-step-b', 27]] as const) {
    await page.locator('#btn-reset-walk').click();
    const step = page.locator('#' + buttonId);
    await step.click();
    await expect(output).toContainText('Inside the Exhibit 3 toy key range');
    const walk = output.locator('.kv').filter({ hasText: 'Walk (vertices)' }).locator('code');
    const [origin] = (await walk.innerText()).split(' → ');
    expect(origin).toBeTruthy();
    expect(await currentVertex()).not.toEqual(origin);
    for (let index = 2; index < length; index++) {
      await step.click();
      expect(await currentVertex()).not.toEqual(origin);
    }
    await step.click();
    expect(await currentVertex()).toEqual(origin);
    await expect(output).toContainText(`${length} ℓ-isogenies from E₀`);
    await expect(output).toContainText('Outside the Exhibit 3 toy key range');
  }
  const { violations } = await new AxeBuilder({ page })
    .include('#graph-output')
    .include('#canvas-graph')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(violations).toEqual([]);
});

test('the SIDH history scopes the published timing and the CSIDH distinction', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('.');
  const exhibit = page.locator('#exhibit-4');
  await expect(exhibit.getByRole('link', { name: 'original SIDH paper' })).toHaveAttribute(
    'href', 'https://doi.org/10.1515/jmc-2012-0015',
  );
  await expect(exhibit).toContainText(/conjectured that this information would not compromise/);
  await expect(exhibit).toContainText(/about ten minutes on one core for SIKEp434/);
  await expect(exhibit).toContainText('entered NIST Round 4');
  await expect(exhibit).toContainText('CSIDH has separate security assumptions.');
  await expect(exhibit).toContainText('This grid illustrates exhaustive enumeration.');
  await expect(exhibit).toContainText(
    /used SIDH's published torsion-point images to avoid\s+searching the entire secret-key space/,
  );
  await expect(exhibit).toContainText('Each exponent is shorter than a full cycle in its own direction.');
  await expect(exhibit).toContainText('The two directions act on the same set of curve classes');
  await expect(exhibit).toContainText('The exact-match percentage is a grid average for a uniformly chosen classroom vector.');
  await expect(exhibit).toContainText('A hand-picked vector has a definite match or mismatch.');
  await expect(page.locator('#exhibit-2')).toContainText('The intermediate curves can differ.');
  const lessons = page.locator('#exhibit-5');
  await expect(lessons).toContainText('conjectured that the leakage was safe');
  await expect(lessons).toContainText('in 2020, two years before the SIDH break');
  await expect(lessons).toContainText('HQC as a backup for ML-KEM');
  await expect(lessons).toContainText('A deployment using a weakened algorithm must still migrate');
  await expect(lessons.getByRole('link', { name: 'NIST’s rationale for choosing HQC' })).toHaveAttribute(
    'href', 'https://doi.org/10.6028/NIST.IR.8545',
  );
  await expect(lessons.getByRole('link', { name: 'original SQIsign paper' })).toHaveAttribute(
    'href', 'https://doi.org/10.1007/978-3-030-64837-4_3',
  );
  const { violations } = await new AxeBuilder({ page })
    .include('#exhibit-4')
    .include('#exhibit-5')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(violations).toEqual([]);
});


test('replay compares intermediate vertices in order on a full cycle', async ({ page }) => {
  await page.goto('.');
  await page.locator('#btn-step-a').click();
  for (let step = 0; step < 27; step++) {
    await page.locator('#btn-step-b').evaluate((button: HTMLButtonElement) => button.click());
  }
  await page.locator('#btn-commute').click();
  const result = page.locator('#commute-output');
  await expect(result).toContainText('different vertices at 27 intermediate steps');
  await expect(result).toContainText('Order does not matter');
  await page.locator('#btn-reset-walk').click();
  await page.locator('#btn-commute').click();
  await expect(result).toContainText('Nothing to swap');
  await expect(result).not.toContainText('Order does not matter');
});


test('the SIDH glossary identifies torsion by finite order', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('.');
  const button = page.locator('button[data-term="torsion"]');
  await button.press('Enter');
  await expect(button).toBeFocused();
  await expect(page.getByRole('tooltip')).toContainText('smallest positive n with nP = O');
  await expect(button).toHaveAccessibleDescription(/Every curve point over a finite field has finite order/);
  const { violations } = await new AxeBuilder({ page }).include('#gloss-popover')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('tooltip')).toBeHidden();
});

test('the agreement glossary distinguishes the curve class from a derived key', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('.');
  const exchange = page.locator('#exhibit-3');
  const commutes = exchange.locator('button[data-term="commutes"]');
  await commutes.press('Enter');
  const glossary = page.getByRole('tooltip');
  await expect(glossary).toContainText('same curve class over GF(419)');
  await expect(glossary).toContainText('encode the shared class and derive a key');
  await expect(commutes).toHaveAccessibleDescription(/This lesson stops at agreement on the class/);
  const { violations } = await new AxeBuilder({ page }).include('#gloss-popover')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(violations).toEqual([]);
});

test('redrawing the exchange graph preserves the completed walks and their accessible result', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('.');
  const graph = page.locator('#canvas-kex');
  await expect(graph).toHaveAccessibleName(/agree at curve-class vertex/);
  for (const [id, value] of [
    ['in-alice-a', '1'], ['in-alice-b', '0'], ['in-bob-a', '0'], ['in-bob-b', '1'],
  ] as const) {
    await page.locator('#' + id).fill(value);
  }
  await page.getByRole('button', { name: 'Run the exchange with these secrets' }).click();
  const pixels = await graph.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await expect(graph).toHaveAccessibleName(/agree at curve-class vertex/);
  expect(await graph.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL())).toBe(pixels);
});

test('the four exchange routes can be read without the canvas', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('.');
  const disclosure = page.locator('#exchange-paths');
  await disclosure.getByText('Paths from the last completed exchange').press('Enter');
  const result = page.locator('#sidh-output .result');
  const routes = disclosure.locator('dd');
  await expect(routes).toHaveCount(4);
  await expect(disclosure.locator('summary')).toBeFocused();

  for (const [id, value] of [
    ['in-alice-a', '1'], ['in-alice-b', '0'], ['in-bob-a', '0'], ['in-bob-b', '1'],
  ] as const) {
    await page.locator('#' + id).fill(value);
  }
  await page.getByRole('button', { name: 'Run the exchange with these secrets' }).press('Enter');
  await expect(disclosure).toHaveJSProperty('open', true);
  const paths = (await routes.allTextContents()).map(text => text.split(' → '));
  expect(paths.map(path => path.length)).toEqual([2, 2, 2, 2]);
  expect(paths[0][0]).toBe(paths[1][0]);
  expect(paths[2][0]).toBe(paths[1][1]);
  expect(paths[3][0]).toBe(paths[0][1]);
  expect(paths[2][1]).toBe(paths[3][1]);
  await expect(result).toContainText('vertex ' + paths[2][1]);

  await page.locator('#in-alice-a').fill('0');
  await expect(page.locator('#secret-draft')).toContainText('last completed exchange');
  expect(await routes.allTextContents()).toEqual(paths.map(path => path.join(' → ')));
  await page.getByRole('button', { name: 'Run the exchange with these secrets' }).press('Enter');
  await expect(routes.nth(0)).toHaveText(paths[0][0]);
  await expect(routes.nth(2)).toHaveText(paths[1][1]);

  const { violations } = await new AxeBuilder({ page }).include('#exchange-paths')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(violations).toEqual([]);
});

test('the introduction scopes exact arithmetic and includes degree-one isogenies', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('.');
  await expect(page.locator('#primer')).toContainText('computes the classroom curve arithmetic exactly over GF(419)');
  await expect(page.locator('#primer')).toContainText('Historical timings come from the cited experiments.');
  const definition = page.locator('#exhibit-1').getByText('The identity map on a curve is a degree-one isogeny.', { exact: false });
  await expect(definition).toContainText('nonconstant algebraic map');
  await expect(definition).toContainText('respects point addition');
  await expect(definition).toContainText('5-isogeny computed with Vélu');
  const scan = await new AxeBuilder({ page }).include('#primer').include('#exhibit-1')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(scan.violations).toEqual([]);
});
