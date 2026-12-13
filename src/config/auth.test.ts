import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ADMIN_ACCOUNT_EMAIL,
  ADMIN_ACCOUNT_EMAILS,
  LOGIN_WELCOME_MESSAGE,
  canAccessAdminStudio,
  canEnterCultivationApp,
  isAdminAccountEmail,
  resolveAccountRole,
} from './auth.ts';

test('LOGIN_WELCOME_MESSAGE matches exact required Chinese greeting', () => {
  assert.equal(LOGIN_WELCOME_MESSAGE, '你好, 祝你学习愉快！');
});

test('only bootstrapped admin emails (verified, case-insensitive) resolve to admin', () => {
  assert.equal(ADMIN_ACCOUNT_EMAIL, 'thuanmmmm8@gmail.com');
  assert.deepEqual(ADMIN_ACCOUNT_EMAILS, [
    'thuanmmmm8@gmail.com',
    'kieugiang11042006@gmail.com',
  ]);
  assert.equal(isAdminAccountEmail('thuanmmmm8@gmail.com'), true);
  assert.equal(isAdminAccountEmail(' ThuanMmmm8@gmail.com '), true);
  assert.equal(isAdminAccountEmail('kieugiang11042006@gmail.com'), true);
  assert.equal(isAdminAccountEmail(' KieuGiang11042006@GMAIL.COM '), true);
  assert.equal(isAdminAccountEmail('other@gmail.com'), false);
  assert.equal(isAdminAccountEmail(null), false);

  assert.equal(resolveAccountRole('thuanmmmm8@gmail.com', true), 'admin');
  assert.equal(resolveAccountRole('THUANMMMM8@GMAIL.COM', true), 'admin');
  assert.equal(resolveAccountRole('kieugiang11042006@gmail.com', true), 'admin');
  assert.equal(resolveAccountRole('KIEUGIANG11042006@GMAIL.COM', true), 'admin');
  assert.equal(resolveAccountRole('kieugiang11042006@gmail.com', false), 'hocvien');
  assert.equal(resolveAccountRole('thuanmmmm8@gmail.com', false), 'hocvien');
  assert.equal(resolveAccountRole('other@gmail.com', true), 'hocvien');
  assert.equal(resolveAccountRole('', true), 'hocvien');
});

test('canAccessAdminStudio blocks non-admin emails even if profile.role is forged', () => {
  assert.equal(
    canAccessAdminStudio({ email: 'thuanmmmm8@gmail.com', role: 'admin' }, false),
    true,
  );
  assert.equal(
    canAccessAdminStudio({ email: 'kieugiang11042006@gmail.com', role: 'admin' }, false),
    true,
  );
  assert.equal(
    canAccessAdminStudio({ email: 'kieugiang11042006@gmail.com', role: 'admin' }, true),
    false,
  );
  assert.equal(
    canAccessAdminStudio({ email: 'hacker@gmail.com', role: 'admin' }, false),
    false,
  );
  assert.equal(
    canAccessAdminStudio({ email: 'thuanmmmm8@gmail.com', role: 'hocvien' }, false),
    false,
  );
  assert.equal(canAccessAdminStudio(null, false), false);
});

test('canEnterCultivationApp requires authenticated verified profile', () => {
  assert.equal(canEnterCultivationApp(null, false), false);
  assert.equal(canEnterCultivationApp({ uid: 'u1' }, true), false);
  assert.equal(canEnterCultivationApp({ uid: 'u1' }, false), true);
});
