import { TableStatus } from '../enums/table-status';
import { TableError } from '../errors/table.error';

export interface TableProperties {
  id: string;
  name: string;
  capacity: number;
  status: TableStatus;
  currentOrderId: string | null;
  createdAt: Date;
  updatedAt: Date;
}
export class Table {
  private constructor(private readonly state: TableProperties) {
    if (
      !state.name ||
      Array.from(state.name).length > 50 ||
      !Number.isInteger(state.capacity) ||
      state.capacity < 1 ||
      state.capacity > 2147483647 ||
      !Object.values(TableStatus).includes(state.status) ||
      (state.status === TableStatus.OCCUPIED) !==
        (state.currentOrderId !== null)
    ) {
      throw new TableError('TABLE_INVALID_STATE');
    }
  }
  static create(id: string, name: string, capacity: number, now: Date): Table {
    return new Table({
      id,
      name,
      capacity,
      status: TableStatus.AVAILABLE,
      currentOrderId: null,
      createdAt: new Date(now),
      updatedAt: new Date(now),
    });
  }
  static rehydrate(state: TableProperties): Table {
    return new Table({
      ...state,
      createdAt: new Date(state.createdAt),
      updatedAt: new Date(state.updatedAt),
    });
  }
  get properties(): TableProperties {
    return {
      ...this.state,
      createdAt: new Date(this.state.createdAt),
      updatedAt: new Date(this.state.updatedAt),
    };
  }
  assertCanTransition(target: TableStatus): void {
    if (!(
      (this.state.status === TableStatus.AVAILABLE &&
        target === TableStatus.INACTIVE) ||
      (this.state.status === TableStatus.INACTIVE &&
        target === TableStatus.AVAILABLE)
    ))
      throw new TableError('TABLE_INVALID_STATE');
  }
  shouldOccupy(orderId: string): boolean {
    if (
      this.state.status === TableStatus.OCCUPIED &&
      this.state.currentOrderId?.toLowerCase() === orderId.toLowerCase()
    )
      return false;
    if (this.state.status === TableStatus.INACTIVE)
      throw new TableError('TABLE_INACTIVE');
    if (this.state.status !== TableStatus.AVAILABLE)
      throw new TableError('TABLE_OCCUPIED');
    return true;
  }
}
