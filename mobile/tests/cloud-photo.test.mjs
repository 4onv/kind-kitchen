import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import ts from 'typescript';
import { cloudPhotoAssets, cloudPhotoUrl, cloudPhotoWidth, CLOUD_PHOTO_TIMEOUT_MS } from '../src/cloudPhoto.ts';

const catalog = {};
const catalogUrl = new URL('../src/photoCatalog.ts', import.meta.url);
vm.runInNewContext(ts.transpileModule(readFileSync(catalogUrl, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, { exports: catalog, require: value => value });

test('Cloudinary mappings name the exact bundled photo present in the public asset export', () => {
  const photos = Object.values(catalog.photos).filter(image => image.kind !== 'illustration');
  assert.equal(photos.length, 38);
  assert.equal(readdirSync(new URL('../assets/photos/', import.meta.url)).filter(name => name.endsWith('.jpg')).length, photos.length);
  for (const [photoId, filename] of Object.entries(cloudPhotoAssets)) {
    const photo = photos.find(candidate => candidate.id === photoId);
    assert(photo, `${photoId} must exist in the photo catalog`);
    const stem = photo.source.split('/').at(-1).replace(/\.jpg$/, '');
    assert.match(filename, new RegExp('^' + stem + '\\.[a-f0-9]{32}\\.jpg$'), photo.id);
    const bundled = readFileSync(new URL(photo.source, catalogUrl));
    const exportedHash = filename.split('.').at(-2);
    assert.equal(createHash('md5').update(bundled).digest('hex'), exportedHash, photo.id + ' must remain the same credited photograph');
  }
  assert.equal(Object.keys(cloudPhotoAssets).length, photos.length);
  for (const image of Object.values(catalog.photos).filter(image => image.kind === 'illustration')) {
    assert.equal(cloudPhotoUrl(image.id), null, 'generated illustrations stay bundled and cannot be relabelled as CDN photographs');
  }
});

test('photo delivery fixes the cloud/source hosts and only allows bounded non-generative transforms', () => {
  for (const width of [0, -1, 640, 1280, 50000, Infinity, NaN]) {
    const url = new URL(cloudPhotoUrl('pizza', width));
    assert.equal(url.origin, 'https://res.cloudinary.com');
    const size = width === 1280 ? 1280 : 640;
    const prefix = '/rmhwgovd/image/fetch/f_auto,q_auto,w_' + size + ',c_limit/';
    assert(url.pathname.startsWith(prefix));
    const source = new URL(decodeURIComponent(url.pathname.slice(prefix.length)));
    assert.equal(source.origin, 'https://kind-kitchen-communihacks.xuechuifengxiaoxiami.chatgpt.site');
    assert.equal(source.pathname, '/assets/assets/photos/' + cloudPhotoAssets.pizza);
    assert.equal(url.search, '');
  }
  for (const id of ['__proto__', 'constructor', 'unknown', 'https://example.com/photo.jpg', '../pizza']) assert.equal(cloudPhotoUrl(id), null);
  assert(CLOUD_PHOTO_TIMEOUT_MS > 0 && CLOUD_PHOTO_TIMEOUT_MS <= 2000);
});

test('CDN dimensions account for rendered width and screen density without unbounded variants', () => {
  assert.equal(cloudPhotoWidth(180, 3), 640, 'small thumbnails avoid enlarged downloads');
  assert.equal(cloudPhotoWidth(320, 2), 640);
  assert.equal(cloudPhotoWidth(320, 3), 1280, 'high-density phone photos retain detail');
  assert.equal(cloudPhotoWidth(390, 1), 640);
  assert.equal(cloudPhotoWidth(180, 1, true), 1280, 'the explicit enlarged view gets the larger reference');
  for (const width of [0, -50, NaN, Infinity, 100000]) {
    for (const density of [0, -1, NaN, Infinity, 1, 3, 100000]) {
      assert([640, 1280].includes(cloudPhotoWidth(width, density)));
    }
  }
});
