import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class AddQuarantineDetection1709000000037 implements MigrationInterface {
  name = 'AddQuarantineDetection1709000000037';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "quarantines" ADD COLUMN IF NOT EXISTS "source" varchar DEFAULT 'manual'`,
    );
    await queryRunner.query(
      `ALTER TABLE "quarantines" ADD COLUMN IF NOT EXISTS "auto_detected" boolean DEFAULT false`,
    );
    await queryRunner.query(
      `ALTER TABLE "quarantines" ADD COLUMN IF NOT EXISTS "detection_metadata" jsonb`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_quarantines_source" ON "quarantines" ("source")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_quarantines_source"`);
    await queryRunner.query(`ALTER TABLE "quarantines" DROP COLUMN IF EXISTS "detection_metadata"`);
    await queryRunner.query(`ALTER TABLE "quarantines" DROP COLUMN IF EXISTS "auto_detected"`);
    await queryRunner.query(`ALTER TABLE "quarantines" DROP COLUMN IF EXISTS "source"`);
  }
}
