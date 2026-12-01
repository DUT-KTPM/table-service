import { createHash, timingSafeEqual } from 'node:crypto';
import { ServiceCredentialsPort } from '../../application/ports/user-auth.port';
export class ServiceCredentials implements ServiceCredentialsPort {
  constructor(private readonly tokens: Readonly<Record<string, string>>) {}
  authenticate(name: string, token: string): boolean {
    const expected = Object.hasOwn(this.tokens, name)
      ? this.tokens[name]
      : undefined;
    if (!expected || !token) return false;
    const hash = (value: string) => createHash('sha256').update(value).digest();
    return timingSafeEqual(hash(expected), hash(token));
  }
}
