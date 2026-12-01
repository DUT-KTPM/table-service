import { Table } from '../../src/domain/entities/table';
import { TableStatus } from '../../src/domain/enums/table-status';
describe('Table invariants', () => {
  const now = new Date('2026-12-01T00:00:00Z');
  it('creates an available table without an order', () => {
    expect(Table.create('id', 'Bàn 01', 4, now).properties).toMatchObject({
      status: TableStatus.AVAILABLE,
      currentOrderId: null,
    });
  });
  it('counts Unicode characters consistently with DTO and PostgreSQL limits', () => {
    expect(Table.create('id', '😀'.repeat(50), 4, now).properties.name).toBe(
      '😀'.repeat(50),
    );
    expect(() => Table.create('id', '😀'.repeat(51), 4, now)).toThrow(
      'TABLE_INVALID_STATE',
    );
  });
  it('recognizes the same UUID owner irrespective of letter case', () => {
    const owner = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
    const table = Table.rehydrate({
      ...Table.create('id', 'Bàn', 4, now).properties,
      status: TableStatus.OCCUPIED,
      currentOrderId: owner,
    });
    expect(table.shouldOccupy(owner.toUpperCase())).toBe(false);
  });
  it.each([0, -1, 1.5, 2147483648])('rejects capacity %s', (capacity) => {
    expect(() => Table.create('id', 'Bàn', capacity, now)).toThrow(
      'TABLE_INVALID_STATE',
    );
  });
  it('rejects impossible persisted ownership', () => {
    const p = Table.create('id', 'Bàn', 4, now).properties;
    expect(() =>
      Table.rehydrate({ ...p, status: TableStatus.OCCUPIED }),
    ).toThrow();
    expect(() => Table.rehydrate({ ...p, currentOrderId: 'owner' })).toThrow();
  });
  it('permits only available/inactive transitions', () => {
    const p = Table.create('id', 'Bàn', 4, now).properties;
    expect(() =>
      Table.rehydrate(p).assertCanTransition(TableStatus.INACTIVE),
    ).not.toThrow();
    expect(() =>
      Table.rehydrate(p).assertCanTransition(TableStatus.AVAILABLE),
    ).toThrow();
    expect(() =>
      Table.rehydrate({
        ...p,
        status: TableStatus.INACTIVE,
      }).assertCanTransition(TableStatus.AVAILABLE),
    ).not.toThrow();
    expect(() =>
      Table.rehydrate({
        ...p,
        status: TableStatus.OCCUPIED,
        currentOrderId: 'owner',
      }).assertCanTransition(TableStatus.INACTIVE),
    ).toThrow();
  });
  it('guards occupation and recognizes a same-owner replay', () => {
    const table = Table.create('id', 'Bàn', 4, now);
    expect(table.shouldOccupy('order')).toBe(true);
    const occupied = Table.rehydrate({
      ...table.properties,
      status: TableStatus.OCCUPIED,
      currentOrderId: 'order',
    });
    expect(occupied.shouldOccupy('order')).toBe(false);
    expect(() => occupied.shouldOccupy('another')).toThrow('TABLE_OCCUPIED');
    expect(() =>
      Table.rehydrate({
        ...table.properties,
        status: TableStatus.INACTIVE,
      }).shouldOccupy('order'),
    ).toThrow('TABLE_INACTIVE');
  });
});
