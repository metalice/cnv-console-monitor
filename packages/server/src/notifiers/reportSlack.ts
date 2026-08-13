import axios from 'axios';

import {
  formatDateRange,
  pluralize,
  type ReportSections,
  type TeamReport,
} from '@cnv-monitor/shared';

import { logger } from '../logger';

const log = logger.child({ module: 'TeamReport:Slack' });

const TIMEOUT_MS = 10_000;

export const buildReportSlackBlocks = (report: TeamReport): Record<string, unknown>[] => {
  const sections: ReportSections = report.config.sections;
  const dateRange = formatDateRange(new Date(report.weekStart), new Date(report.weekEnd));
  const componentLabel = report.component ? ` (${report.component})` : '';
  const stats = report.aggregateStats;
  const includedReports = report.personReports.filter(pr => !pr.excluded);

  const totalPRsMerged =
    stats?.prsMerged ?? includedReports.reduce((sum, per) => sum + per.stats.prsMerged, 0);
  const totalTicketsDone =
    stats?.ticketsDone ?? includedReports.reduce((sum, per) => sum + per.stats.ticketsDone, 0);
  const totalCommits =
    stats?.commitCount ?? includedReports.reduce((sum, per) => sum + per.stats.commitCount, 0);
  const totalStoryPoints =
    stats?.storyPoints ??
    includedReports.reduce((sum, per) => sum + per.stats.storyPointsCompleted, 0);
  const totalContributors = stats?.contributorCount ?? includedReports.length;

  const blocks: Record<string, unknown>[] = [
    {
      text: {
        text: `CNV UI Team Report: ${dateRange}${componentLabel}`,
        type: 'plain_text',
      },
      type: 'header',
    },
  ];

  if (sections.stats) {
    blocks.push({
      text: {
        text: [
          `:white_check_mark: ${pluralize(totalPRsMerged, 'PR')} merged`,
          `:ballot_box_with_check: ${pluralize(totalTicketsDone, 'ticket')} done`,
          `:pencil: ${pluralize(totalCommits, 'commit')}`,
          `:dart: ${totalStoryPoints} story points`,
          `:busts_in_silhouette: ${pluralize(totalContributors, 'contributor')}`,
        ].join('  |  '),
        type: 'mrkdwn',
      },
      type: 'section',
    });
  }

  if (sections.highlights) {
    if (report.taskSummary?.weekHighlights) {
      blocks.push(
        { type: 'divider' },
        {
          text: { text: `*Highlights*\n${report.taskSummary.weekHighlights}`, type: 'mrkdwn' },
          type: 'section',
        },
      );
    } else if (report.managerHighlights) {
      blocks.push(
        { type: 'divider' },
        {
          text: { text: `*Highlights*\n${report.managerHighlights}`, type: 'mrkdwn' },
          type: 'section',
        },
      );
    }
  }

  if (sections.blockers && report.taskSummary?.blockers && report.taskSummary.blockers.length > 0) {
    const blockerLines = report.taskSummary.blockers
      .map(blocker => `:warning: ${blocker.description}`)
      .join('\n');
    blocks.push({
      text: { text: `*Blockers*\n${blockerLines}`, type: 'mrkdwn' },
      type: 'section',
    });
  }

  if (sections.teamBreakdown) {
    const personLines = includedReports
      .map(pr => {
        const stuckCount = pr.prs.filter(prItem => prItem.isStuck).length;
        const blockedCount = pr.stats.ticketsBlocked;
        const flags = [
          stuckCount > 0 ? `:rotating_light: ${stuckCount} stuck` : '',
          blockedCount > 0 ? `:no_entry: ${blockedCount} blocked` : '',
        ]
          .filter(Boolean)
          .join(' ');

        return `*${pr.member.displayName}*: ${pr.stats.prsMerged} merged, ${pr.stats.ticketsDone} done ${flags}`.trim();
      })
      .join('\n');

    if (personLines) {
      blocks.push(
        { type: 'divider' },
        {
          text: { text: `*Team*\n${personLines}`, type: 'mrkdwn' },
          type: 'section',
        },
      );
    }
  }

  return blocks;
};

export const sendReportSlack = async (report: TeamReport, webhookUrl: string): Promise<void> => {
  const blocks = buildReportSlackBlocks(report);
  await axios.post(webhookUrl, { blocks }, { timeout: TIMEOUT_MS });
  log.info({ weekId: report.weekId }, 'Slack team report sent');
};
