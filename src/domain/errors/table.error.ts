export type TableErrorCode =
  | 'TABLE_NOT_FOUND'
  | 'TABLE_NAME_EXISTS'
  | 'TABLE_INVALID_STATE'
  | 'TABLE_INACTIVE'
  | 'TABLE_OCCUPIED';
export class TableError extends Error {
  constructor(public readonly code: TableErrorCode) {
    super(code);
  }
}
