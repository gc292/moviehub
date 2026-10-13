const test = require('node:test');
const assert = require('node:assert/strict');
const { selectUsers } = require('../src/agent');

const HOUR = 3600 * 1000;
const NOW = Date.parse('2026-10-13T12:00:00Z');
const opts = { now: NOW, staleHours: 24, maxUsers: 5 };

const profile = (id, over = {}) => ({ id, display_name: `u${id}`, interests: ['sci-fi'], bio: '', ...over });
const hoursAgo = (h) => new Date(NOW - h * HOUR);
const ids = (selected) => selected.map((s) => s.profile.id);

test('skips profiles with no bio and no interests', () => {
  const profiles = [profile(1, { interests: [], bio: '' }), profile(2, { interests: [], bio: '   ' })];
  assert.deepEqual(selectUsers(profiles, new Map(), opts), []);
});

test('a bio alone or interests alone makes a profile eligible', () => {
  const profiles = [profile(1, { interests: [], bio: 'loves heist movies' }), profile(2, { interests: ['drama'], bio: '' })];
  assert.deepEqual(ids(selectUsers(profiles, new Map(), opts)), [1, 2]);
});

test('never-cached users are selected with reason "new"', () => {
  const [picked] = selectUsers([profile(1)], new Map(), opts);
  assert.equal(picked.reason, 'new');
});

test('users with a fresh cache are skipped', () => {
  const newest = new Map([[1, hoursAgo(1)]]);
  assert.deepEqual(selectUsers([profile(1)], newest, opts), []);
});

test('users whose newest row is older than staleHours are selected with reason "stale"', () => {
  const newest = new Map([[1, hoursAgo(30)]]);
  const [picked] = selectUsers([profile(1)], newest, opts);
  assert.equal(picked.reason, 'stale');
});

test('never-cached users come before stale ones regardless of id order', () => {
  const newest = new Map([[1, hoursAgo(30)]]);
  assert.deepEqual(ids(selectUsers([profile(1), profile(2)], newest, opts)), [2, 1]);
});

test('stale users are ordered stalest first', () => {
  const newest = new Map([[1, hoursAgo(30)], [2, hoursAgo(50)], [3, hoursAgo(40)]]);
  assert.deepEqual(ids(selectUsers([profile(1), profile(2), profile(3)], newest, opts)), [2, 3, 1]);
});

test('never selects more than maxUsers', () => {
  const profiles = [1, 2, 3, 4, 5, 6, 7].map((id) => profile(id));
  assert.deepEqual(ids(selectUsers(profiles, new Map(), opts)), [1, 2, 3, 4, 5]);
});

test('staleHours 0 disables refreshing but still serves never-cached users', () => {
  const newest = new Map([[1, hoursAgo(500)]]);
  const picked = selectUsers([profile(1), profile(2)], newest, { ...opts, staleHours: 0 });
  assert.deepEqual(ids(picked), [2]);
});
