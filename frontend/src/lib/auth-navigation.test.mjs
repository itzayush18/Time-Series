import test from 'node:test';
import assert from 'node:assert/strict';
import { loginDestination, loginUrl } from './auth-navigation.ts';

test('login returns to the requested local page, preserving experiment filters', () => {
  assert.equal(loginDestination('/leaderboard/imputation?dataset=ECL&mask=0.25', 'user'), '/leaderboard/imputation?dataset=ECL&mask=0.25');
  assert.equal(loginDestination('/admin/pages/guide%2Fintroduction', 'admin'), '/admin/pages/guide%2Fintroduction');
  assert.equal(loginDestination('/admin/pages/guide%2Fdatasets%2Fcatalog%2FNovel%20dataset', 'admin'), '/admin/pages/guide%2Fdatasets%2Fcatalog%2FNovel%20dataset');
});
test('return paths reject external destinations, login loops and role-restricted routes', () => {
  for (const value of ['https://example.org', '//example.org', '/\\example.org', '/%2f%2fexample.org', '/login', '/admin/login', '/%00bad', '/%GG']) {
    assert.equal(loginDestination(value, 'user'), '/account', value);
  }
  assert.equal(loginDestination('/admin/pages', 'user'), '/account');
  assert.equal(loginDestination('/admin/users', 'admin'), '/admin');
  assert.equal(loginDestination('/admin/users', 'superadmin'), '/admin/users');
});
test('expired admin sessions retain their route and select admin sign-in', () => {
  const url = new URL(loginUrl('/admin/models?model=TimesNet', true), 'https://test');
  assert.equal(url.searchParams.get('mode'), 'admin');
  assert.equal(url.searchParams.get('expired'), '1');
  assert.equal(url.searchParams.get('next'), '/admin/models?model=TimesNet');
  assert.equal(new URL(loginUrl('/admin?tab=review'), 'https://test').searchParams.get('mode'), 'admin');
});
