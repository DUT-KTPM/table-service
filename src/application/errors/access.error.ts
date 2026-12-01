export type AccessErrorCode =
  'UNAUTHORIZED' | 'FORBIDDEN' | 'ACCOUNT_LOCKED' | 'DEPENDENCY_UNAVAILABLE';
export class AccessError extends Error {
  constructor(public readonly code: AccessErrorCode) {
    super(code);
  }
}
