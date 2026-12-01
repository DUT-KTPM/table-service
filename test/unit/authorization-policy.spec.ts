import { assertUserAccess } from '../../src/application/use-cases/assert-user-access';
import { Role } from '../../src/application/ports/user-auth.port';
describe('current account authorization policy', () => {
  it.each<Role>(['MANAGER', 'STAFF'])(
    'allows active %s on shared routes',
    (role) => {
      expect(() =>
        assertUserAccess({ id: 'subject', role, status: 'ACTIVE' }, [
          'MANAGER',
          'STAFF',
        ]),
      ).not.toThrow();
    },
  );
  it('does not infer permissions from a different role', () => {
    expect(() =>
      assertUserAccess({ id: 'subject', role: 'STAFF', status: 'ACTIVE' }, [
        'MANAGER',
      ]),
    ).toThrow('FORBIDDEN');
    expect(() =>
      assertUserAccess({ id: 'subject', role: 'MANAGER', status: 'ACTIVE' }, [
        'STAFF',
      ]),
    ).toThrow('FORBIDDEN');
  });
  it.each<Role>(['MANAGER', 'STAFF'])(
    'rejects locked %s before checking permissions',
    (role) => {
      expect(() =>
        assertUserAccess({ id: 'subject', role, status: 'LOCKED' }, [
          'MANAGER',
          'STAFF',
        ]),
      ).toThrow('ACCOUNT_LOCKED');
    },
  );
  it('rejects a missing current user and an empty allowlist', () => {
    expect(() => assertUserAccess(null, ['MANAGER', 'STAFF'])).toThrow(
      'UNAUTHORIZED',
    );
    expect(() =>
      assertUserAccess(
        { id: 'subject', role: 'MANAGER', status: 'ACTIVE' },
        [],
      ),
    ).toThrow('FORBIDDEN');
  });
});
