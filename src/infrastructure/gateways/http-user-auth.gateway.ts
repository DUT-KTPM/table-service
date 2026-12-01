import { AccessError } from '../../application/errors/access.error';
import {
  UserAuthOutput,
  UserAuthPort,
} from '../../application/ports/user-auth.port';
import { UserAuthStatusResponse } from '../external-dtos/user-auth-status.dto';
export class HttpUserAuthGateway implements UserAuthPort {
  constructor(
    private readonly baseUrl: string,
    private readonly token: string,
    private readonly timeoutMs: number,
  ) {}
  async getAuthStatus(id: string): Promise<UserAuthOutput | null> {
    try {
      const response = await fetch(
        new URL(
          '/internal/users/' + encodeURIComponent(id) + '/auth-status',
          this.baseUrl,
        ),
        {
          headers: { 'X-Service-Name': 'table', 'X-Service-Token': this.token },
          signal: AbortSignal.timeout(this.timeoutMs),
          redirect: 'error',
        },
      );
      if (response.status === 404) {
        const errorBody = (await response.json()) as {
          error?: { code?: unknown };
        };
        if (errorBody?.error?.code === 'USER_NOT_FOUND') return null;
        throw new Error('Invalid upstream route');
      }
      if (response.status !== 200) throw new Error('Upstream failure');
      const body = (await response.json()) as UserAuthStatusResponse;
      const data = body?.data;
      if (
        !data ||
        typeof data.id !== 'string' ||
        data.id.toLowerCase() !== id.toLowerCase() ||
        !['MANAGER', 'STAFF'].includes(data.role) ||
        !['ACTIVE', 'LOCKED'].includes(data.status)
      )
        throw new Error('Invalid upstream body');
      return {
        id: data.id.toLowerCase(),
        role: data.role,
        status: data.status,
      };
    } catch {
      throw new AccessError('DEPENDENCY_UNAVAILABLE');
    }
  }
}
