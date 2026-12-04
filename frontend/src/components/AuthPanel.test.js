import { authMessage } from './AuthPanel';
jest.mock('firebase/auth', () => ({}));

test('authentication failures are actionable and do not leak raw provider errors', () => {
  expect(authMessage({ code: 'auth/invalid-credential' })).toMatch(/email or password/);
  expect(authMessage({ code: 'auth/operation-not-allowed' })).toMatch(/Enable this sign-in provider/);
  expect(authMessage({ code: 'auth/unauthorized-domain' })).toMatch(/Authorized domains/);
  expect(authMessage({ code: 'auth/configuration-not-found' })).toMatch(/Get started/);
  expect(authMessage({ message: 'secret diagnostic' })).not.toContain('secret diagnostic');
});
