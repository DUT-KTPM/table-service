import { createPublicKey, generateKeyPairSync, randomUUID } from 'node:crypto';
import { sign } from 'jsonwebtoken';
import { JwtAccessToken } from '../../src/infrastructure/security/jwt-access-token';
import { ServiceCredentials } from '../../src/infrastructure/security/service-credentials';
import { securityConfig } from '../../src/infrastructure/config/security.config';
describe('real JWT verification and service credentials', () => {
  const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const subject = randomUUID();
  const verifier = new JwtAccessToken(keys.publicKey);
  function token(payload: Record<string, unknown> = {}) {
    return sign(
      { sub: subject, iss: 'csms-user-service', aud: 'csms-api', ...payload },
      keys.privateKey,
      { algorithm: 'RS256', expiresIn: 1800 },
    );
  }
  it('verifies a signed RS256 token', () =>
    expect(verifier.verify(token())).toBe(subject));
  it('normalizes a valid UUID subject for identity comparison', () => {
    expect(verifier.verify(token({ sub: subject.toUpperCase() }))).toBe(
      subject,
    );
  });
  it.each([
    { iss: 'wrong' },
    { aud: 'wrong' },
    { sub: 'bad' },
    { iat: Math.floor(Date.now() / 1000) + 100 },
    { iat: Math.floor(Date.now() / 1000) - 1900 },
  ])('rejects invalid claims %j', (payload) => {
    expect(() => verifier.verify(token(payload))).toThrow('UNAUTHORIZED');
  });
  it('rejects tampered, unsigned, symmetric and wrong-key tokens', () => {
    const symmetric = sign({ sub: subject }, 'test-only-secret', {
      algorithm: 'HS256',
    });
    const other = generateKeyPairSync('rsa', { modulusLength: 2048 });
    expect(() => verifier.verify(symmetric)).toThrow();
    expect(() => verifier.verify(token() + 'x')).toThrow();
    expect(() => new JwtAccessToken(other.publicKey).verify(token())).toThrow();
    expect(() => verifier.verify('eyJhbGciOiJub25lIn0.e30.')).toThrow();
  });
  it('requires exp/iat and the contract lifetime', () => {
    for (const payload of [
      { sub: subject },
      { sub: subject, exp: Math.floor(Date.now() / 1000) + 60 },
    ]) {
      const value = sign(
        { ...payload, iss: 'csms-user-service', aud: 'csms-api' },
        keys.privateKey,
        { algorithm: 'RS256', noTimestamp: true },
      );
      expect(() => verifier.verify(value)).toThrow();
    }
  });
  it('binds tokens to exact caller names', () => {
    const credentials = new ServiceCredentials({
      order: 'test-order',
      billing: 'test-billing',
    });
    expect(credentials.authenticate('order', 'test-order')).toBe(true);
    expect(credentials.authenticate('billing', 'test-order')).toBe(false);
    expect(credentials.authenticate('order', '')).toBe(false);
    expect(credentials.authenticate('toString', 'anything')).toBe(false);
  });
  it('rejects invalid/missing security configuration without exposing secrets', () => {
    expect(() => securityConfig({})).toThrow('JWT_PUBLIC_KEY');
    const env = {
      JWT_PUBLIC_KEY: createPublicKey(keys.privateKey)
        .export({ type: 'spki', format: 'pem' })
        .toString(),
      USER_SERVICE_URL: 'http://user-service:3001',
      TABLE_TO_USER_SERVICE_TOKEN: 'test-outgoing',
      ORDER_SERVICE_TOKEN: 'test-order',
      BILLING_SERVICE_TOKEN: 'test-billing',
    };
    expect(securityConfig(env).timeoutMs).toBe(3000);
    expect(() =>
      securityConfig({ ...env, BILLING_SERVICE_TOKEN: 'test-order' }),
    ).toThrow('different');
    expect(() =>
      securityConfig({
        ...env,
        USER_SERVICE_URL: 'http://secret@example.invalid',
      }),
    ).toThrow('without credentials');
  });
});
