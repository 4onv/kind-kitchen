import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSearchHistory, mergeSearchHistory } from '../src/searchHistory.ts';

const item = (query, id = query) => ({ id, originalQuery: query, normalizedQuery: query, recipeId: 'pizza', recipeTitle: 'Pizza', createdAt: 1794000000000 });
test('history rejects malformed or query-mismatched records without losing valid entries', () => {
  const valid = item('pizza without milk');
  assert.deepEqual(parseSearchHistory([null, {}, valid, { ...valid, normalizedQuery: 'pizza' }, { ...valid, createdAt: 'yesterday' }]), [valid]);
});
test('history merging collapses spelling duplicates but retains dietary requests', () => {
  const result = mergeSearchHistory([item('pizza', 'cloud')], [item('pizzzaaaa', 'local'), item('pizza without milk'), item('pizza for 2')]);
  assert.deepEqual(result.map(x => x.originalQuery), ['pizza', 'pizza without milk', 'pizza for 2']);
});
test('history remains bounded and preserves full original requests', () => {
  const rows = Array.from({ length: 30 }, (_, i) => item(`meal ${i}`));
  assert.equal(parseSearchHistory(rows).length, 20);
  assert.equal(mergeSearchHistory([], rows).length, 20);
  const corrected = { ...item('pizzzaaaa without milk'), normalizedQuery: 'pizza without milk' };
  assert.equal(parseSearchHistory([corrected])[0].originalQuery, 'pizzzaaaa without milk');
});
