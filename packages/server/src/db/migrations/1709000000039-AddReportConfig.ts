import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class AddReportConfig1709000000039 implements MigrationInterface {
  name = 'AddReportConfig1709000000039';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "weekly_reports" ADD COLUMN IF NOT EXISTS "report_config" jsonb DEFAULT '{}'`,
    );

    const fullConfig = JSON.stringify({
      ai: { identityMapping: true, personSummary: true, taskSummary: true },
      limits: { maxCommitsPerPerson: 20, maxPRsPerPerson: 50 },
      sections: {
        blockers: true,
        commitTable: true,
        highlights: true,
        prTable: true,
        stats: true,
        taskSummary: true,
        teamBreakdown: true,
        ticketTable: true,
        trends: true,
      },
      template: 'full',
    });

    await queryRunner.query(
      `UPDATE "weekly_reports" SET "report_config" = $1 WHERE "report_config" = '{}'::jsonb OR "report_config" IS NULL`,
      [fullConfig],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "weekly_reports" DROP COLUMN IF EXISTS "report_config"`);
  }
}
