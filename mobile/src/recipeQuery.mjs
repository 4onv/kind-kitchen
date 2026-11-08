// Shared by Expo and the server. Pure text handling: no provider calls, catalog
// matching, ingredient substitutions, or removal of dietary/quantity modifiers.
const foodWords = new Set([
  'pizza', 'pizzas', 'pasta', 'taco', 'tacos', 'pao', 'pancake', 'pancakes',
  'oatmeal', 'omelet', 'omelette', 'sandwich', 'sandwiches', 'salad', 'soup',
  'burger', 'burgers', 'spaghetti', 'macaroni', 'lasagna', 'lasagne', 'quesadilla',
  'tortilla', 'burrito', 'curry', 'rice', 'noodles', 'banana', 'bananas', 'apple',
  'apples', 'pineapple', 'pineapples', 'avocado', 'tomato', 'tomatoes', 'potato', 'potatoes', 'broccoli',
  'cauliflower', 'chicken', 'beef', 'pork', 'fish', 'tuna', 'salmon', 'shrimp',
  'egg', 'eggs', 'cheese', 'peanut', 'peanuts', 'beans', 'beets', 'yogurt',
  'yoghurt', 'bread', 'toast', 'butter', 'oats', 'hummus',
]);

// Only familiar misspellings enter one-edit matching. Applying edit distance to
// every unknown word would turn real words/dishes (e.g. paste, tacu) into foods.
const commonTypos = new Set([
  'piza', 'pizaa', 'pizsa', 'pizaz', 'pizz', 'pastaa', 'psta', 'patsa', 'pasat',
  'psata', 'taoc', 'tacco', 'tcaos', 'tacso', 'tacoss', 'panckae', 'pankake',
  'pancke', 'oatmel', 'omlette', 'sandwhich', 'sandwihc', 'salid', 'suop',
  'sopu', 'burgre', 'spagetti', 'spagheti', 'macroni', 'lasgna', 'quesdilla',
  'tortila', 'burrto', 'nodles', 'bananna', 'banan', 'bnana', 'appel', 'avacado',
  'avocdo', 'tomatoe', 'potatoe', 'chiken', 'chikcen', 'chickne', 'salomn',
  'shirmp', 'chese', 'cheesse', 'peenut', 'peenuts', 'yogrt', 'yoghurtt', 'pinapple', 'pinapples',
]);

const skeleton = word => word.replace(/([a-z])\1+/g, '$1');

// One insertion/deletion/substitution, or one adjacent transposition.
function oneEdit(left, right) {
  if (Math.abs(left.length - right.length) > 1) return false;
  if (left.length === right.length) {
    const differences = [];
    for (let i = 0; i < left.length; i++) if (left[i] !== right[i]) differences.push(i);
    if (differences.length === 1) return true;
    const [a, b] = differences;
    return differences.length === 2 && b === a + 1 && left[a] === right[b] && left[b] === right[a];
  }
  const [short, long] = left.length < right.length ? [left, right] : [right, left];
  let a = 0, b = 0, skipped = false;
  while (a < short.length && b < long.length) {
    if (short[a] === long[b]) { a++; b++; }
    else { if (skipped) return false; skipped = true; b++; }
  }
  return true;
}

function correctWord(token) {
  const word = token.toLowerCase();
  if (!/^[a-z]{3,32}$/.test(word) || foodWords.has(word)) return token;
  let candidates = [];
  if (/([a-z])\1{2,}/.test(word)) {
    const key = skeleton(word);
    candidates = [...foodWords].filter(food => skeleton(food) === key);
  } else if (commonTypos.has(word)) {
    candidates = [...foodWords].filter(food => oneEdit(word, food));
  }
  // A close match is insufficient when more than one food is plausible.
  if (candidates.length !== 1) return token;
  const corrected = candidates[0];
  if (token === token.toUpperCase()) return corrected.toUpperCase();
  if (/^[A-Z][a-z]+$/.test(token)) return corrected[0].toUpperCase() + corrected.slice(1);
  return corrected;
}

/** Correct only recognized food-word typos; preserve all other query content. */
export function normalizeRecipeQuery(input) {
  if (typeof input !== 'string') throw new TypeError('Recipe query must be a string.');
  return input.trim().replace(/\s+/g, ' ').replace(/\p{L}+/gu, correctWord);
}

/** Exact normalized request identity, including every modifier and punctuation. */
export function recipeQueryKey(input) {
  return normalizeRecipeQuery(input).toLowerCase();
}
