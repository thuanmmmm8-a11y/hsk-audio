import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTACT_CONFIG } from '../config/contactConfig';
import { copyContactPhoneText, isMobileContactDevice } from './contactMenu';

test('CONTACT_CONFIG exposes exact phone, tel, Zalo, and Facebook endpoints', () => {
  assert.equal(CONTACT_CONFIG.phoneNumber, '0943913596');
  assert.equal(CONTACT_CONFIG.telHref, 'tel:0943913596');
  assert.equal(CONTACT_CONFIG.zaloUrl, 'https://zalo.me/0943913596');
  assert.equal(CONTACT_CONFIG.facebookUrl, 'https://www.facebook.com/share/1EsvCRdGJS/');
});

test('isMobileContactDevice separates phones/tablets from desktop browsers accurately', () => {
  assert.equal(
    isMobileContactDevice({
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
      maxTouchPoints: 5,
      viewportWidth: 390,
    }),
    true,
  );
  assert.equal(
    isMobileContactDevice({
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8)',
      maxTouchPoints: 5,
      viewportWidth: 412,
    }),
    true,
  );
  assert.equal(
    isMobileContactDevice({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0.0.0',
      maxTouchPoints: 0,
      viewportWidth: 1440,
    }),
    false,
  );
  assert.equal(
    isMobileContactDevice({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0.0.0',
      maxTouchPoints: 0,
      viewportWidth: 390,
    }),
    false,
  );
});

test('copyContactPhoneText copies phone text via clipboard writer and handles errors cleanly', async () => {
  let captured = '';
  const ok = await copyContactPhoneText('0943913596', async (text) => {
    captured = text;
  });
  assert.equal(ok, true);
  assert.equal(captured, '0943913596');

  const failed = await copyContactPhoneText('0943913596', async () => {
    throw new Error('Clipboard denied');
  });
  assert.equal(failed, false);
});
