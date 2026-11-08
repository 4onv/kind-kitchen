import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseDishImage, dishImageSignature, dishImageUrl } from '../src/dishImages.ts';
const recipe = JSON.parse(readFileSync(new URL('../src/recipes.json', import.meta.url)))[0];
const generated = { key: 'a'.repeat(64), mimeType: 'image/png', generated: true, provider: 'gemini' };
test('picture descriptors reject arbitrary paths, incomplete photo credits and false provenance', () => {
  assert.deepEqual(parseDishImage(generated), generated);
  for (const patch of [{ key: '../secret' }, { mimeType: 'image/svg+xml' }, { provider: 'other' }, { provider: 'commons' }, { generated: false }]) assert.equal(parseDishImage({ ...generated, ...patch }), null);
  const photo = { ...generated, provider: 'commons', generated: false, creator: 'Photographer', license: 'CC BY 4.0', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Dish.jpg', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' };
  assert.deepEqual(parseDishImage(photo), photo);
  assert.equal(parseDishImage({ ...photo, sourceUrl: 'javascript:alert(1)' }), null);
  assert.equal(parseDishImage({ ...photo, licenseUrl: 'https://user:pass@evil.example/' }), null);
  assert.equal(dishImageUrl('https://example.com/api/mobile', generated.key), `https://example.com/api/mobile/dish-image?key=${generated.key}`);
  assert.throws(() => dishImageUrl('https://example.com', '../secret'));
});
test('saved picture identity distinguishes dishes, ingredients, amounts, diets and preparation', () => {
  const signature = dishImageSignature(recipe);
  assert.equal(dishImageSignature({ ...recipe, id: 'another-device' }), signature);
  for (const changed of [
    { ...recipe, title: 'Pineapple pizza' }, { ...recipe, servings: recipe.servings + 1 },
    { ...recipe, allergens: [...recipe.allergens, 'Peanut'] },
    { ...recipe, ingredients: recipe.ingredients.map((item, i) => i ? item : { ...item, amount: '20 mL' }) },
    { ...recipe, steps: recipe.steps.map((item, i) => i ? item : { ...item, instruction: 'An altered method.' }) },
  ]) assert.notEqual(dishImageSignature(changed), signature);
});
