import { describe, it, expect } from 'vitest';
import { decodeToken, isExpired } from './jwt';

function makeToken(payload: object): string {
  const base64 = btoa(JSON.stringify(payload));
  const base64url = base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `header.${base64url}.signature`;
}

const payload = { sub: 2, email: 't1@test.com', iat: 1_000, exp: 8_200 };

describe('decodeToken', () => {
  it('returns the payload of a valid token', () => {
    expect(decodeToken(makeToken(payload))).toEqual(payload);
  });

  it('handles base64url characters (- and _)', () => {
    const tricky = { ...payload, email: 'user>>>???@test.com' };
    const token = makeToken(tricky);
    expect(token).toMatch(/[-_]/);

    expect(decodeToken(token)).toEqual(tricky);
  });

  it('returns null for garbage', () => {
    expect(decodeToken('not-a-token')).toBeNull();
    expect(decodeToken('a.%%%.c')).toBeNull();
  });

  it('returns null when expected fields are missing', () => {
    expect(decodeToken(makeToken({ sub: 2 }))).toBeNull();
  });
});

describe('isExpired', () => {
  it('is false before exp', () => {
    expect(isExpired(payload, 8_199_000)).toBe(false);
  });

  it('is true at and after exp', () => {
    expect(isExpired(payload, 8_200_000)).toBe(true);
    expect(isExpired(payload, 9_000_000)).toBe(true);
  });
});
