import { AccessError } from '../errors/access.error';
import { Role, UserAuthOutput } from '../ports/user-auth.port';
export function assertUserAccess(
  user: UserAuthOutput | null,
  allowed: readonly Role[],
): void {
  if (!user) throw new AccessError('UNAUTHORIZED');
  if (user.status !== 'ACTIVE') throw new AccessError('ACCOUNT_LOCKED');
  if (!allowed.includes(user.role)) throw new AccessError('FORBIDDEN');
}
