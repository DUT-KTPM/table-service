import { KeyObject } from 'node:crypto';
import { verify } from 'jsonwebtoken';
import { isUUID } from 'class-validator';
import { AccessTokenPort } from '../../application/ports/user-auth.port';
import { AccessError } from '../../application/errors/access.error';
export class JwtAccessToken implements AccessTokenPort {
  constructor(private readonly key: KeyObject) {}
  verify(token: string): string {
    try {
      const claims = verify(token, this.key, {
        algorithms: ['RS256'],
        issuer: 'csms-user-service',
        audience: 'csms-api',
        maxAge: '30m',
      });
      const now = Math.floor(Date.now() / 1000);
      if (
        typeof claims === 'string' ||
        typeof claims.sub !== 'string' ||
        !isUUID(claims.sub) ||
        !Number.isInteger(claims.iat) ||
        !Number.isInteger(claims.exp) ||
        claims.iat! > now ||
        claims.exp! - claims.iat! !== 1800
      )
        throw new Error('Invalid claims');
      return claims.sub.toLowerCase();
    } catch {
      throw new AccessError('UNAUTHORIZED');
    }
  }
}
