import { RecipeImageError, MAX_RECIPE_IMAGE_BYTES } from './recipe-image.mjs';

const API = 'https://commons.wikimedia.org/w/api.php';
const HEADER = { 'User-Agent': 'KindKitchen/1.0 (https://kind-kitchen-communihacks.xuechuifengxiaoxiami.chatgpt.site; accessible cooking photo lookup)', 'Api-User-Agent': 'KindKitchen/1.0 (https://kind-kitchen-communihacks.xuechuifengxiaoxiami.chatgpt.site)' };
const IMAGE_HOSTS = new Set(['upload.wikimedia.org', 'thumb.wikimedia.org']);
const unavailable = () => new RecipeImageError(404, 'RECIPE_PHOTO_UNAVAILABLE', 'A matching dish photograph was not found. You can keep using the recipe.');
const timeout = () => new RecipeImageError(503, 'RECIPE_IMAGE_TIMEOUT', 'The photo search took too long. You can keep using the recipe.');
const upstream = () => new RecipeImageError(503, 'RECIPE_PHOTO_UPSTREAM', 'The photograph service is temporarily unavailable. Please try again shortly.', 60);
const normalize = value => String(value || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const generic = new Set(['easy', 'simple', 'beginner', 'beginners', 'friendly', 'helper', 'supported', 'homemade', 'recipe']);
// These three Commons photographs were visually reviewed as focused finished
// dishes. Fetch current metadata and licensing; never reuse stale copied credits.
const REVIEWED_DISH_PHOTOS = Object.freeze({
  'french fries': 'File:French fries with salt.jpg',
  'potato salad': 'File:Potato Salad.jpg',
  'egg fried rice': 'File:"Egg Fried Rice".jpg',
});

/** Only presentation/difficulty words are removed; toppings and preparation remain. */
export function recipePhotoSearchTitle(recipe) {
  if (typeof recipe?.title !== 'string' || recipe.title.length > 100) throw unavailable();
  const original = normalize(recipe.title);
  let clean = original;
  const ovenMethod = /\boven method\b/.test(clean);
  clean = clean.replace(/\boven method\b/g, '').replace(/\bfrom frozen\b/g, '')
    .replace(/\b(?:using )?(?:ready to eat|fully cooked|pre cooked|precooked)\b/g, '')
    .replace(/\bwith (?:a |your )?helper\b/g, '').replace(/\bfor beginners\b/g, '');
  const words = clean.split(' ').filter(word => word && !generic.has(word));
  if (!words.length || words.length > 16) throw unavailable();
  const result = `${ovenMethod && !words.includes('oven') ? 'oven ' : ''}${words.join(' ')}`;
  // These preparation suffixes repeat the dish's named ingredient. Strip only
  // these complete known phrases, never an extra topping or dietary qualifier.
  if (result === 'potato salad with canned potatoes') return 'potato salad';
  if (/^egg fried rice with eggs?$/.test(result) && /\bwith (?:pre cooked|precooked|fully cooked|ready to eat) eggs?$/.test(original)) return 'egg fried rice';
  return result === 'fries' ? 'french fries' : result;
}

export function recipePhotoSearchTitles(recipe) {
  const title = recipePhotoSearchTitle(recipe), result = [title];
  // A finished fries reference may show a different cooking method. This never
  // changes a topping, potato type or recipe instruction; UI labels it an example.
  if (/^(?:oven (?:baked )?|baked )(?:french |sweet potato |potato )?fries$/.test(title)) {
    const dish = title.replace(/^(?:oven (?:baked )?|baked )/, '');
    result.push(dish === 'fries' ? 'french fries' : dish);
  }
  return result;
}

export function plainPhotoCredit(value, max = 300) {
  return String(value || '').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '').replace(/<[^>]*>/g, ' ')
    .replace(/&#(x[0-9a-f]+|\d+);/gi, (_, code) => {
      const n = code[0].toLowerCase() === 'x' ? parseInt(code.slice(1), 16) : Number(code);
      return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : '';
    }).replace(/&(amp|lt|gt|quot|apos|nbsp);/gi, (_, code) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' })[code.toLowerCase()])
    .replace(/<[^>]*>/g, ' ').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}
const meta = (info, name) => plainPhotoCredit(info.extmetadata?.[name]?.value, name === 'ImageDescription' || name === 'Categories' ? 3000 : 500);
const modifierWords = new Set(['pineapple','pepperoni','chicken','beef','pork','bacon','ham','shrimp','prawn','seafood','fish','tuna','salmon','cheese','peanut','almond','cashew','walnut','mushroom','truffle','cajun','schezwan','szechuan','chilli','chili','sweet','vegan','vegetarian','gluten','dairy']);
const otherDishWords = new Set(['momo','dumpling','sausage','currywurst','burger','hamburger','cheeseburger','milkshake','sandwich','hotdog','pizza','sushi','noodle','parotta','soup','curry','taco','burrito','nugget','steak','omelette','pancake','waffle']);
const singular = token => ({ eggs: 'egg', potatoes: 'potato', tomatoes: 'tomato', prawns: 'prawn', mushrooms: 'mushroom', peanuts: 'peanut', almonds: 'almond', cashews: 'cashew', walnuts: 'walnut', momos:'momo', dumplings:'dumpling', sausages:'sausage', burgers:'burger', hamburgers:'hamburger', cheeseburgers:'cheeseburger', milkshakes:'milkshake', sandwiches:'sandwich', hotdogs:'hotdog', pizzas:'pizza', noodles:'noodle', soups:'soup', curries:'curry', tacos:'taco', burritos:'burrito', nuggets:'nugget', steaks:'steak', omelettes:'omelette', pancakes:'pancake', waffles:'waffle' })[token] || token;
const tokens = text => normalize(text).split(' ').map(singular).filter(Boolean);

/** Titles must retain every requested dish word; known extra toppings are rejected. */
export function recipePhotoCandidateScore(page, recipe, title = recipePhotoSearchTitle(recipe)) {
  const info = page?.imageinfo?.[0];
  if (!info || !['image/jpeg', 'image/png', 'image/webp'].includes(info.mime) || !/^File:/i.test(page.title || '')) return -1;
  const name = normalize(page.title.replace(/^File:/i, '').replace(/\.(?:jpg|jpeg|png|webp)$/i, ''));
  const requested = tokens(title), named = tokens(name), namedSet = new Set(named);
  if (!requested.every(word => namedSet.has(word))) return -1;
  const description = normalize(meta(info, 'ImageDescription'));
  if (/\b(?:drawing|illustration|painting|ai generated|generated by|midjourney|stable diffusion|menu|logo|packaging|portrait|collage|montage|buffet|assortment|food platter|combo meal|meal combo)\b/.test(`${name} ${description} ${normalize(meta(info, 'Categories'))}`)) return -1;
  const allowed = new Set(tokens(`${title} ${(recipe.ingredients || []).map(item => item.name).join(' ')}`));
  if (tokens(`${name} ${description}`).some(word => modifierWords.has(word) && !allowed.has(word))) return -1;
  // A side-by-side meal is not a focused reference for one requested dish. Its
  // extra dish must be named in the request, not merely share an ingredient.
  const requestedSet = new Set(requested);
  if (tokens(`${name} ${description}`).some(word => otherDishWords.has(word) && !requestedSet.has(word))) return -1;
  // Prefer the plain dish over location/restaurant/multiple-dish variants.
  return 100 - Math.max(0, named.length - requested.length) * 4 - Math.min(20, Number(page.index) || 0);
}

function credits(page, info) {
  const license = meta(info, 'LicenseShortName'), creator = meta(info, 'Artist');
  if (!creator || creator.length > 300 || meta(info, 'Restrictions')) return null;
  let licenseUrl;
  if (/^CC0(?: 1\.0)?$/i.test(license)) licenseUrl = 'https://creativecommons.org/publicdomain/zero/1.0/';
  else if (/^Public domain$/i.test(license)) licenseUrl = 'https://creativecommons.org/publicdomain/mark/1.0/';
  else {
    const match = license.match(/^CC BY(-SA)? (1\.0|2\.0|2\.5|3\.0|4\.0)$/i);
    if (!match) return null;
    licenseUrl = `https://creativecommons.org/licenses/by${match[1] ? '-sa' : ''}/${match[2]}/`;
    // A conflicting metadata URL must never be silently replaced with an approved license.
    let supplied;
    try { supplied = new URL(info.extmetadata?.LicenseUrl?.value); } catch { return null; }
    const approvedPath = `/licenses/by${match[1] ? '-sa' : ''}/${match[2]}`;
    if (!['http:', 'https:'].includes(supplied.protocol) || supplied.hostname !== 'creativecommons.org' || supplied.username || supplied.password || supplied.port || !(supplied.pathname === approvedPath || supplied.pathname.startsWith(`${approvedPath}/`))) return null;
  }
  const sourceUrl = `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`;
  if (sourceUrl.length > 700) return null;
  const result = { sourceUrl, creator, license, licenseUrl };
  return new TextEncoder().encode(JSON.stringify(result)).byteLength <= 1600 ? result : null;
}
function imageUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !IMAGE_HOSTS.has(url.hostname) || url.username || url.password || url.port || !url.pathname.startsWith('/wikipedia/commons/') || !/\.(?:jpe?g|png|webp)$/i.test(url.pathname)) return null;
    url.search = ''; url.hash = ''; return url.href;
  } catch { return null; }
}
function abortError(signal) {
  return signal.reason?.name === 'TimeoutError' ? timeout() : new RecipeImageError(499, 'RECIPE_IMAGE_CANCELLED', 'Photo search cancelled.');
}
async function bounded(work, signal) {
  if (signal.aborted) throw abortError(signal);
  let stop;
  try { return await Promise.race([Promise.resolve().then(work), new Promise((_, reject) => { stop = () => reject(abortError(signal)); signal.addEventListener('abort', stop, { once: true }); })]); }
  finally { signal.removeEventListener('abort', stop); }
}
async function readBytes(response, signal, limit) {
  if (Number(response.headers.get('content-length')) > limit) { void response.body?.cancel().catch(() => {}); throw unavailable(); }
  const reader = response.body?.getReader();
  if (!reader) throw unavailable();
  const parts = []; let length = 0;
  try {
    while (true) {
      const { value, done } = await bounded(() => reader.read(), signal);
      if (done) break;
      length += value.byteLength;
      if (length > limit) throw unavailable();
      parts.push(value);
    }
  } catch (error) { void reader.cancel().catch(() => {}); throw error; }
  finally { reader.releaseLock(); }
  const bytes = new Uint8Array(length); let offset = 0;
  for (const part of parts) { bytes.set(part, offset); offset += part.byteLength; }
  return bytes;
}
function detectMime(bytes) {
  if (bytes.length < 12) return null;
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
  if ([137,80,78,71,13,10,26,10].every((byte, i) => bytes[i] === byte)) return 'image/png';
  if (String.fromCharCode(...bytes.slice(0,4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8,12)) === 'WEBP') return 'image/webp';
  return null;
}

/** Free, bounded Commons lookup. Call only after validating the complete recipe. */
export async function findRecipePhoto(recipe, { fetchImpl = fetch, signal, timeoutMs = 8000, onDiagnostic = value => console.warn('[recipe-photo]', JSON.stringify(value)) } = {}) {
  const titles = recipePhotoSearchTitles(recipe);
  const reviewed = titles.find(title => Object.hasOwn(REVIEWED_DISH_PHOTOS, title));
  const lookups = [...(reviewed ? [{ title:reviewed, file:REVIEWED_DISH_PHOTOS[reviewed] }] : []), ...titles.map(title => ({ title }))];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException('Photo lookup timed out', 'TimeoutError')), Math.min(8000, Math.max(1, timeoutMs)));
  const cancel = () => controller.abort(signal.reason);
  if (signal?.aborted) cancel(); else signal?.addEventListener('abort', cancel, { once: true });
  const active = controller.signal;
  const counts = { searches:0, pages:0, matches:0, licensed:0, downloads:0 };
  let stage = 'search', warnings = 0, externalFailure = false;
  // Only fixed codes, stages, counts and HTTP status are logged. Never include
  // a recipe, search query, source URL, provider body or caught error message.
  const warn = (code, status) => {
    if (++warnings > 4) return;
    try { onDiagnostic({ stage, code, ...(Number.isInteger(status) && status >= 100 && status <= 599 ? { status } : {}), ...counts }); } catch { /* Diagnostics cannot break lookup. */ }
  };
  try {
    let attempts = 0;
    for (const { title, file } of lookups) {
      stage = 'search'; counts.searches++;
      const query = new URLSearchParams({ action:'query', format:'json', formatversion:'2', ...(file ? { titles:file } : { generator:'search', gsrsearch:`intitle:"${title}" filetype:bitmap`, gsrnamespace:'6', gsrlimit:'12' }), prop:'imageinfo', iiprop:'url|mime|size|extmetadata', iiurlwidth:'640', iiextmetadatalanguage:'en', iiextmetadatafilter:'Artist|LicenseShortName|LicenseUrl|ImageDescription|Categories|Restrictions' });
      const response = await bounded(() => fetchImpl(`${API}?${query}`, { headers: HEADER, signal: active, redirect:'manual' }), active);
      if (!response.ok) { warn('HTTP_ERROR', response.status); void response.body?.cancel().catch(() => {}); throw upstream(); }
      stage = 'search_body';
      let data;
      try { data = JSON.parse(new TextDecoder().decode(await readBytes(response, active, 512 * 1024))); }
      catch (error) { if (active.aborted) throw abortError(active); warn('INVALID_RESPONSE',response.status); throw upstream(); }
      if (!data || typeof data !== 'object' || data.error || (!data.query && !data.batchcomplete)) { warn('API_ERROR',response.status); throw upstream(); }
      const pages = (Array.isArray(data.query?.pages) ? data.query.pages : []).slice(0,12);
      counts.pages += pages.length;
      const candidates = pages.filter(page => !file || page.title === file)
        .map(page => ({ page, score: recipePhotoCandidateScore(page, recipe, title) })).filter(item => item.score >= 0).sort((a,b) => b.score-a.score);
      counts.matches += candidates.length;
      for (const { page } of candidates) {
      const info = page.imageinfo[0], attribution = credits(page, info);
      const url = imageUrl(info.thumburl) || (info.size <= MAX_RECIPE_IMAGE_BYTES ? imageUrl(info.url) : null);
      if (!url || !attribution) continue;
      counts.licensed++;
      if (++attempts > 2) break;
      stage = 'image'; counts.downloads++;
      try {
        const image = await bounded(() => fetchImpl(url, { headers:HEADER, signal:active, redirect:'manual' }), active);
        if (!image.ok) { warn('HTTP_ERROR',image.status); externalFailure=true; void image.body?.cancel().catch(() => {}); continue; }
        const mimeType = image.headers.get('content-type')?.split(';')[0].trim();
        if (!['image/jpeg','image/png','image/webp'].includes(mimeType)) { warn('INVALID_MIME',image.status); externalFailure=true; void image.body?.cancel().catch(() => {}); continue; }
        stage = 'image_body';
        const bytes = await readBytes(image, active, MAX_RECIPE_IMAGE_BYTES);
        if (detectMime(bytes) !== mimeType) { warn('INVALID_RASTER',image.status); externalFailure=true; continue; }
        return { bytes, mimeType, generated:false, provider:'commons', ...attribution };
      } catch (error) { if (active.aborted) throw abortError(active); warn('FETCH_OR_BODY_ERROR'); externalFailure=true; }
      }
    }
    stage = 'lookup'; warn(externalFailure ? 'UPSTREAM_UNAVAILABLE' : 'NO_MATCH');
    if (externalFailure) throw upstream();
    throw unavailable();
  } catch (error) {
    if (active.aborted) { warn(active.reason?.name === 'TimeoutError' ? 'TIMEOUT' : 'CANCELLED'); throw abortError(active); }
    if (error instanceof RecipeImageError) throw error;
    warn('FETCH_OR_BODY_ERROR'); throw upstream();
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', cancel); }
}
