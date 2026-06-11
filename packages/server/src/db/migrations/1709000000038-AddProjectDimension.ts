import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class AddProjectDimension1709000000038 implements MigrationInterface {
  name = 'AddProjectDimension1709000000038';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "launches" ADD COLUMN IF NOT EXISTS "jira_project" varchar DEFAULT ''`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_launches_jira_project" ON "launches" ("jira_project")`,
    );

    await queryRunner.query(
      `ALTER TABLE "weekly_reports" ADD COLUMN IF NOT EXISTS "jira_project" varchar DEFAULT ''`,
    );
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_weekly_reports_week_component"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "idx_weekly_reports_week_component_project" ON "weekly_reports" ("week_id", "component", "jira_project")`,
    );

    await queryRunner.query(
      `ALTER TABLE "quarantines" ADD COLUMN IF NOT EXISTS "jira_project" varchar DEFAULT ''`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_quarantines_jira_project" ON "quarantines" ("jira_project")`,
    );

    await queryRunner.query(
      `ALTER TABLE "team_members_weekly" ADD COLUMN IF NOT EXISTS "jira_project" varchar DEFAULT ''`,
    );

    await queryRunner.query(
      `ALTER TABLE "component_mappings" ADD COLUMN IF NOT EXISTS "jira_project" varchar DEFAULT ''`,
    );

    await queryRunner.query(
      `ALTER TABLE "weekly_repos" ADD COLUMN IF NOT EXISTS "jira_project" varchar DEFAULT ''`,
    );

    await queryRunner.query(
      `ALTER TABLE "acknowledgments" ADD COLUMN IF NOT EXISTS "jira_project" varchar DEFAULT ''`,
    );

    await queryRunner.query(
      `ALTER TABLE "triage_log" ADD COLUMN IF NOT EXISTS "jira_project" varchar DEFAULT ''`,
    );

    await queryRunner.query(
      `ALTER TABLE "notification_subscriptions" ADD COLUMN IF NOT EXISTS "projects" text DEFAULT '[]'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "notification_subscriptions" DROP COLUMN IF EXISTS "projects"`,
    );
    await queryRunner.query(`ALTER TABLE "triage_log" DROP COLUMN IF EXISTS "jira_project"`);
    await queryRunner.query(`ALTER TABLE "acknowledgments" DROP COLUMN IF EXISTS "jira_project"`);
    await queryRunner.query(`ALTER TABLE "weekly_repos" DROP COLUMN IF EXISTS "jira_project"`);
    await queryRunner.query(
      `ALTER TABLE "component_mappings" DROP COLUMN IF EXISTS "jira_project"`,
    );
    await queryRunner.query(
      `ALTER TABLE "team_members_weekly" DROP COLUMN IF EXISTS "jira_project"`,
    );

    await queryRunner.query(`DROP INDEX IF EXISTS "idx_quarantines_jira_project"`);
    await queryRunner.query(`ALTER TABLE "quarantines" DROP COLUMN IF EXISTS "jira_project"`);

    await queryRunner.query(`DROP INDEX IF EXISTS "idx_weekly_reports_week_component_project"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "idx_weekly_reports_week_component" ON "weekly_reports" ("week_id", "component")`,
    );
    await queryRunner.query(`ALTER TABLE "weekly_reports" DROP COLUMN IF EXISTS "jira_project"`);

    await queryRunner.query(`DROP INDEX IF EXISTS "idx_launches_jira_project"`);
    await queryRunner.query(`ALTER TABLE "launches" DROP COLUMN IF EXISTS "jira_project"`);
  }
}
