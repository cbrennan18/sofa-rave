import test from 'node:test';
import assert from 'node:assert/strict';
import { isAllowedPermission, isAllowedUrl } from '../src/request-filter.js';

const packaged = { packaged: true };

test('allows only the app, blob and data schemes', () => {
  for (const url of ['app://sofa/index.html', 'blob:app://sofa/1234', 'data:text/plain,hi']) {
    assert.equal(isAllowedUrl(url, packaged), true, url);
  }
  for (const url of [
    'http://example.com/', 'https://example.com/', 'ws://example.com/', 'wss://example.com/',
    'ftp://example.com/', 'file:///etc/hosts', 'http://localhost:5173/', 'devtools://x/', 'nonsense',
  ]) {
    assert.equal(isAllowedUrl(url, packaged), false, url);
  }
});

test('allows DevTools only when unpackaged', () => {
  assert.equal(isAllowedUrl('devtools://devtools/x.js', { packaged: false }), true);
  assert.equal(isAllowedUrl('https://example.com/', { packaged: false }), false);
});

test('grants only screen capture and fullscreen', () => {
  assert.equal(isAllowedPermission('display-capture'), true);
  assert.equal(isAllowedPermission('fullscreen'), true);
  for (const p of ['media', 'geolocation', 'notifications', 'openExternal', 'usb']) {
    assert.equal(isAllowedPermission(p), false, p);
  }
});
