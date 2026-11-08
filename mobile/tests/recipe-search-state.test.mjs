import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  rememberRecipeRequest, requestedRecipeId, restoreRecipeRequests,
  requestNeedsExactMatch, recipeRetryDeadline, matchesExactRecipe, recipeSearchRequestKey,
} from '../src/recipeSearchState.ts';

test('original requests survive storage and typo-equivalent requests reuse the same guide', () => {
  const original = 'Pizzzaaaa without milk for 2';
  const saved = rememberRecipeRequest([], original, 'custom-pizza');
  const restored = restoreRecipeRequests(JSON.parse(JSON.stringify(saved)), new Set(['custom-pizza']));
  assert.equal(restored[0].originalQuery, original);
  assert.equal(restored[0].normalizedQuery, 'Pizza without milk for 2');
  assert.equal(requestedRecipeId(restored, 'pizza  without milk for 2'), 'custom-pizza');
  assert.equal(requestedRecipeId(restored, 'pizza without peanuts for 2'), undefined);
  assert.equal(requestedRecipeId(restored, 'pizza without milk for 4'), undefined);
  assert.equal(requestedRecipeId(restored, 'pizza'), undefined);
});

test('restore rejects missing recipes and malformed requests, and rederives the normalized key', () => {
  const restored = restoreRecipeRequests([
    { originalQuery: 'pizzzaaaa without milk', normalizedQuery: 'pizza', recipeId: 'custom', matchVersion: 2 },
    { originalQuery: 'pizza without milk', recipeId: 'custom', matchVersion: 2 },
    { originalQuery: 'cheese pizza', recipeId: 'custom' }, // Old ingredient-based shortcut is unproven.
    { originalQuery: 'pasta', recipeId: 'deleted' },
    { originalQuery: '', recipeId: 'custom' }, null,
    { originalQuery: 42, recipeId: 'custom' },
  ], new Set(['custom']));
  assert.equal(restored.length, 1);
  assert.equal(restored[0].normalizedQuery, 'pizza without milk');
  assert.equal(requestedRecipeId(restored, 'pizza'), undefined);
  const replaced = rememberRecipeRequest(restored, 'Pizza without milk', 'new');
  assert.equal(replaced.length, 1);
  assert.equal(replaced[0].recipeId, 'new');
});

test('recipe reuse preserves toppings; ingredient overlap is only a browsing suggestion', () => {
  const pineapple = { id: 'custom-pineapple', title: 'Pineapple Pizza', ingredients: [{ name: 'Cheese' }] };
  assert.equal(matchesExactRecipe('cheese pizza', pineapple), false);
  assert.equal(matchesExactRecipe('pizza', pineapple), false);
  assert.equal(matchesExactRecipe('pinapple pizza', pineapple), true);
  assert.equal(matchesExactRecipe('pineapple pizza without cheese', pineapple), false);
  assert.equal(matchesExactRecipe('pineapple pizza for 4', pineapple), false);
  const starter = { id: 'warm-pita-pizza', title: 'Warm Pita Pizza' };
  assert.equal(matchesExactRecipe('pizzzaaaa', starter), true);
  assert.equal(matchesExactRecipe('cheese pizza', starter), true);
  assert.equal(matchesExactRecipe('pineapple pizza', starter), false);
  const requests = rememberRecipeRequest([], 'pinapple pizza', pineapple.id);
  assert.equal(requestedRecipeId(requests, 'pineapple pizza'), pineapple.id);
  assert.equal(requestedRecipeId(requests, 'cheese pizza'), undefined);
});

test('retry identity retains the exact source page independently of the meal field', () => {
  const request = { query: 'Recipe from link', sourceUrl: 'https://recipes.example/Pizza?ID=ABC' };
  assert.notEqual(recipeSearchRequestKey(request), recipeSearchRequestKey({ ...request, sourceUrl: request.sourceUrl.toLowerCase() }));
  assert.notEqual(recipeSearchRequestKey(request), recipeSearchRequestKey({ query: request.query }));
  assert.equal(recipeSearchRequestKey({ query: 'pinapple pizza' }), recipeSearchRequestKey({ query: 'pineapple pizza' }));
});

test('ingredient matching never claims to satisfy explicit dietary, amount, or method constraints', () => {
  for (const query of ['pizza without milk', 'nut-free pizza', 'vegan pizza', 'pizza for 2', 'raw tuna', 'pasta allergy to wheat', 'low salt pasta']) {
    assert.equal(requestNeedsExactMatch(query), true, query);
  }
  assert.equal(requestNeedsExactMatch('pizza'), false);
  assert.equal(requestNeedsExactMatch('tomato pasta'), false);
});

test('retry timing uses the server delay, supports HTTP dates, and has a finite fallback', () => {
  const now = Date.parse('2026-11-07T18:00:00Z');
  assert.equal(recipeRetryDeadline(90, null, now), now + 90000);
  assert.equal(recipeRetryDeadline(5, '90', now), now + 5000);
  assert.equal(recipeRetryDeadline(undefined, '30', now), now + 30000);
  assert.equal(recipeRetryDeadline(undefined, 'Sat, 07 Nov 2026 18:02:00 GMT', now), now + 120000);
  assert.equal(recipeRetryDeadline(undefined, 'Sat, 07 Nov 2026 17:00:00 GMT', now), now);
  assert.equal(recipeRetryDeadline(Infinity, 'not a time', now), now + 60000);
});
