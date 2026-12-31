import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { onRequest } from '../functions/bryllup/upload.js';

const origin = 'https://wutborg.dk';
const key = 'example-test-only-123';
const id = crypto.randomUUID();
const photo = await readFile(new URL('../assets/bryllup.webp', import.meta.url));

async function upload({method = 'POST', body = photo, headers = {}, put = assert.fail, secret = key} = {}) {
  const request = new Request(origin + '/bryllup/upload', {
    method, body: method === 'POST' ? body : null,
    headers: {
      Origin: origin, Authorization: 'Bearer ' + key,
      'X-Upload-Id': id, 'Content-Length': String(body.length), ...headers
    }
  });
  const result = await onRequest({request, env: { WEDDING_PHOTOS: {put}, WEDDING_KEY: secret }});
  assert.match(result.headers.get('Cache-Control'), /no-store/);
  return result.status;
}

test('No public reads, invalid keys, cross-origin submissions or missing configuration', async () => {
  assert.equal(await upload({method: 'OPTIONS'}), 204);
  assert.equal(await upload({method: 'OPTIONS', secret: ''}), 503);
  for (const method of ['GET', 'HEAD', 'DELETE', 'PUT']) assert.equal(await upload({method}), 405);
  assert.equal(await upload({secret: ''}), 503);
  assert.equal(await upload({headers: {Authorization: ''}}), 403);
  assert.equal(await upload({headers: {Origin: 'https://example.com'}}), 403);
});

test('Reject unsafe names, size mismatches and renamed files before storage', async () => {
  assert.equal(await upload({headers: {'X-Upload-Id': '../test'}}), 400);
  assert.equal(await upload({headers: {'Content-Length': '25000001'}}), 413);
  assert.equal(await upload({headers: {'Content-Length': '1'}}), 400);
  assert.equal(await upload({body: '<svg onload="alert(1)"></svg>', headers: {'Content-Type':'image/png'}}), 415);
});

test('Preserve image bytes and prevent overwrites on retry', async () => {
  let writes = 0;
  const put = async (path, data, options) => {
    assert.equal(path, id + '.webp');
    assert.deepEqual(Buffer.from(data), photo);
    assert.deepEqual(options.onlyIf, {etagDoesNotMatch: '*'});
    writes++;
    return writes === 1 ? {} : null;
  };
  assert.equal(await upload({put}), 204);
  assert.equal(await upload({put}), 204);
  assert.equal(writes, 2);
  assert.equal(await upload({put: async () => { throw Error('offline'); }}), 503);
});

import { onRequest as album } from '../functions/bryllup/album.js';
const albumToken = crypto.randomUUID();
const file = id + '.webp';
const albumRequest = (method, headers, query = '', bucket = {}) => album({
  request: new Request(origin + '/bryllup/album' + query, { method, headers }),
  env: { WEDDING_ADMIN: albumToken, WEDDING_KEY: key, WEDDING_PHOTOS: bucket }
});
const access = { 'X-Album-Link': albumToken };

test('Album refuses writes, guest access and arbitrary object names', async () => {
  for (const method of ['POST','PUT','PATCH','DELETE']) {
    assert.equal((await albumRequest(method,access,'?file='+file)).status,405);
  }
  for (const headers of [{},{'X-Album-Link':key},{Authorization:'Bearer '+key},{Cookie:'__Secure-wedding_album='+key}]) {
    assert.equal((await albumRequest('GET',headers)).status,401);
    assert.equal((await albumRequest('GET',headers,'?file='+file)).status,401);
  }
  assert.equal((await albumRequest('GET',access,'?file=other.svg')).status,404);
});

test('Private link lists photos, issues a scoped cookie and streams original bytes', async () => {
  const object = {key:file, uploaded:new Date(), size:photo.length};
  const result = await albumRequest('GET',access,'',{
    list: async () => ({ objects:[object,{key:'ignore.txt'}],truncated:true,cursor:'more' })
  });
  assert.equal(result.status,200);
  assert.match(result.headers.get('cache-control'),/no-store/);
  const cookie = result.headers.get('set-cookie');
  assert.match(cookie,/Path=\/bryllup\/album; Max-Age=2592000; Secure; HttpOnly; SameSite=Strict/);
  assert.deepEqual(await result.json(), { photos:[{...object,uploaded:object.uploaded.toISOString()}],cursor:'more' });
  const image = await albumRequest('GET',{Cookie:cookie.split(';')[0]},'?file='+file,{
    get: async name => name===file ? {body:photo,size:photo.length} : null
  });
  assert.equal(image.headers.get('content-type'),'image/webp');
  assert.match(image.headers.get('cache-control'),/no-store/);
  assert.deepEqual(Buffer.from(await image.arrayBuffer()),photo);
});
