import { AccessError } from '../errors/access.error';
import { assertUserAccess } from './assert-user-access';
import {
  AccessTokenPort,
  UserAuthPort,
  Role,
  ServiceCredentialsPort,
} from '../ports/user-auth.port';
export class AuthorizeUseCase {
  constructor(
    private readonly tokens: AccessTokenPort,
    private readonly users: UserAuthPort,
    private readonly services: ServiceCredentialsPort,
  ) {}
  async user(token: string, allowed: readonly Role[]): Promise<void> {
    const id = this.tokens.verify(token);
    const user = await this.users.getAuthStatus(id);
    assertUserAccess(user, allowed);
  }
  service(name: string, token: string, allowed: readonly string[]): void {
    if (!this.services.authenticate(name, token))
      throw new AccessError('UNAUTHORIZED');
    if (!allowed.includes(name)) throw new AccessError('FORBIDDEN');
  }
}
