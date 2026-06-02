import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class AddFeedbackReads1709000000036 implements MigrationInterface {
  name = 'AddFeedbackReads1709000000036';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "feedback_reads" (
        "id" SERIAL PRIMARY KEY,
        "feedback_id" int NOT NULL,
        "user_email" varchar NOT NULL,
        "read_at" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "uq_feedback_read" UNIQUE ("feedback_id", "user_email")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_feedback_reads_feedback_id" ON "feedback_reads" ("feedback_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_feedback_reads_user_email" ON "feedback_reads" ("user_email")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "feedback_reads"`);
  }
}
