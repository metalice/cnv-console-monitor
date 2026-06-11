import { AppDataSource } from '../data-source';
import { Acknowledgment } from '../entities/Acknowledgment';

import type { AcknowledgmentRecord } from './types';

const acknowledgments = () => AppDataSource.getRepository(Acknowledgment);

const toAckRecord = (row: Acknowledgment): AcknowledgmentRecord => ({
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- defensive: DB data
  acknowledged_at: row.acknowledged_at?.toISOString() ?? undefined,
  component: row.component ?? undefined,
  date: row.date,
  notes: row.notes ?? undefined,
  reviewer: row.reviewer,
});

export const addAcknowledgment = async (ack: AcknowledgmentRecord): Promise<void> => {
  await acknowledgments().save({
    component: ack.component ?? null,
    date: ack.date,
    jira_project: ack.jira_project ?? '',
    notes: ack.notes ?? null,
    reviewer: ack.reviewer,
  });
};

export const getAcknowledgmentsForDate = async (
  date: string,
  component?: string,
  jiraProject?: string,
): Promise<AcknowledgmentRecord[]> => {
  const where: Record<string, unknown> = { date };
  if (component) {
    where.component = component;
  }
  if (jiraProject) {
    where.jira_project = jiraProject;
  }
  const rows = await acknowledgments().find({
    order: { acknowledged_at: 'ASC' },
    where,
  });
  return rows.map(toAckRecord);
};

export const deleteAcknowledgment = async (
  date: string,
  reviewer: string,
  component?: string,
  jiraProject?: string,
): Promise<void> => {
  const where: Record<string, unknown> = { date, reviewer };
  if (component) {
    where.component = component;
  }
  if (jiraProject) {
    where.jira_project = jiraProject;
  }
  await acknowledgments().delete(where);
};

export const getAckHistory = async (
  days: number,
): Promise<{ date: string; reviewer: string; acknowledged_at: string | null }[]> => {
  const sinceDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  return acknowledgments()
    .createQueryBuilder('a')
    .select(['a.date as date', 'a.reviewer as reviewer', 'a.acknowledged_at as acknowledged_at'])
    .where('a.date >= :sinceDate', { sinceDate })
    .orderBy('a.date', 'DESC')
    .addOrderBy('a.acknowledged_at', 'ASC')
    .getRawMany();
};

export const getApproverStats = async (
  days: number,
): Promise<{ reviewer: string; totalReviews: number; lastReviewDate: string }[]> => {
  const sinceDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const rows: Record<string, unknown>[] = await acknowledgments()
    .createQueryBuilder('a')
    .select('a.reviewer', 'reviewer')
    .addSelect('COUNT(*)', 'totalReviews')
    .addSelect('MAX(a.date)', 'lastReviewDate')
    .where('a.date >= :sinceDate', { sinceDate })
    .groupBy('a.reviewer')
    .orderBy('"totalReviews"', 'DESC')
    .getRawMany();
  return rows.map(row => ({
    lastReviewDate: row.lastReviewDate as string,
    reviewer: row.reviewer as string,
    totalReviews: Number(row.totalReviews),
  }));
};
