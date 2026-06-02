import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class AddQuarantineEnrichment1709000000035 implements MigrationInterface {
  name = 'AddQuarantineEnrichment1709000000035';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "quarantines" ADD COLUMN IF NOT EXISTS "unique_id" varchar`,
    );
    await queryRunner.query(
      `ALTER TABLE "quarantines" ADD COLUMN IF NOT EXISTS "fix_pr_url" varchar(512)`,
    );
    await queryRunner.query(
      `ALTER TABLE "quarantines" ADD COLUMN IF NOT EXISTS "fix_pr_status" varchar`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_quarantines_unique_id" ON "quarantines" ("unique_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_quarantines_unique_id"`);
    await queryRunner.query(`ALTER TABLE "quarantines" DROP COLUMN IF EXISTS "fix_pr_status"`);
    await queryRunner.query(`ALTER TABLE "quarantines" DROP COLUMN IF EXISTS "fix_pr_url"`);
    await queryRunner.query(`ALTER TABLE "quarantines" DROP COLUMN IF EXISTS "unique_id"`);
  }
}
