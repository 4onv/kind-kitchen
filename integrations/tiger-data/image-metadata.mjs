const ID = /^[a-z0-9][a-z0-9_-]{0,99}$/;
export const validImageId = value => typeof value === 'string' && ID.test(value);
function text(value, max) { if (typeof value !== 'string' || !value.trim() || value.length > max || /[\u0000-\u001f]/.test(value)) throw Error('Invalid image text'); return value.trim(); }
function publicUrl(value) {
  const source = text(value, 2048), url = new URL(source);
  if (url.protocol !== 'https:' || url.username || url.password || url.port || !url.hostname.includes('.') || /(?:^|\.)(localhost|local|internal|test)$/.test(url.hostname) || url.hostname.includes(':') || /^\d+(?:\.\d+){3}$/.test(url.hostname)) throw Error('Use a public HTTPS image URL');
  // This app's immutable public image hash is an identifier, not a credential.
  const publicDishHash = url.pathname === '/api/mobile/dish-image' && url.searchParams.size === 1 && /^[a-f0-9]{64}$/.test(url.searchParams.get('key') || '');
  if ([...url.searchParams.keys()].some(key => /token|secret|signature|authorization|^x-amz-/i.test(key) || (key === 'key' && !publicDishHash))) throw Error('Do not store signed or secret image URLs');
  return source;
}

/** Attribution only: images remain on the existing R2/asset host. Never fetch these URLs here. */
export function validateImageMetadata(input) {
  const fields = ['id', 'kind', 'name', 'url', 'sourceUrl', 'creator', 'license', 'licenseUrl', 'mediaType', 'provenance'];
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(key => !fields.includes(key)) || !validImageId(input.id) || !['dish', 'ingredient'].includes(input.kind) || !['photo', 'illustration'].includes(input.mediaType)) throw Error('Invalid image metadata');
  const image = { id: input.id, kind: input.kind, name: text(input.name, 200), url: publicUrl(input.url), mediaType: input.mediaType, creator: text(input.creator, 300) };
  if (input.sourceUrl !== undefined) image.sourceUrl = publicUrl(input.sourceUrl);
  if (input.license !== undefined) image.license = text(input.license, 160);
  if (input.licenseUrl !== undefined) image.licenseUrl = publicUrl(input.licenseUrl);
  if (input.provenance !== undefined) image.provenance = text(input.provenance, 500);
  if (image.mediaType === 'photo' && (!image.sourceUrl || !image.license)) throw Error('Real photographs need source and license attribution');
  if (image.mediaType === 'illustration' && !image.provenance) throw Error('Illustrations need honest provenance');
  return image;
}
