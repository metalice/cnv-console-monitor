export const APP_VERSION = '1.0.0';

type WhatsNewItem = {
  title: string;
  description: string;
  path?: string;
};

/** Keep this list short and current — surface recent user-visible work. */
export const WHATS_NEW_ITEMS: WhatsNewItem[] = [
  {
    description:
      'Status chips, search, clear filters, deep links, and an on-page Submit feedback button.',
    path: '/feedback',
    title: 'Feedback board UX',
  },
  {
    description:
      'Verify ReportPortal, Jira, Jenkins, Git, Smartsheet, AI, Job Insight, and repositories in one progress modal.',
    path: '/settings',
    title: 'Test all connections',
  },
  {
    description:
      'Import the configured History Range (default 180 days) without wiping existing launches.',
    path: '/settings?tab=polling',
    title: 'Fill historical data',
  },
  {
    description:
      'Dedicated Settings tab for poll interval, history range, and pipeline run history.',
    path: '/settings?tab=polling',
    title: 'Polling settings tab',
  },
  {
    description:
      'Select a Jira project first to scope components, then narrow the dashboard by component.',
    title: 'Project → component filter cascade',
  },
  {
    description: 'Jira connection tests validate every selected project, not only the primary key.',
    path: '/settings?tab=integrations&sub=jira',
    title: 'Multi-project Jira test messaging',
  },
];
