import { MigrationInterface, QueryRunner } from 'typeorm';
export class CreateTables1796000000000 implements MigrationInterface {
  async up(query: QueryRunner): Promise<void> {
    await query.query(`CREATE TABLE tables (
      id uuid PRIMARY KEY,
      name varchar(50) NOT NULL CONSTRAINT uq_tables_name UNIQUE,
      capacity integer NOT NULL CHECK (capacity > 0),
      status varchar(20) NOT NULL DEFAULT 'AVAILABLE',
      current_order_id uuid CONSTRAINT uq_tables_current_order UNIQUE,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT ck_tables_owner CHECK (
        (status = 'OCCUPIED' AND current_order_id IS NOT NULL) OR
        (status IN ('AVAILABLE','INACTIVE') AND current_order_id IS NULL)
      )
    )`);
  }
  async down(query: QueryRunner): Promise<void> {
    await query.query('DROP TABLE tables');
  }
}
