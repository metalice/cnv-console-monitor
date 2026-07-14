import { BellIcon, CheckCircleIcon, KeyIcon } from '@patternfly/react-icons';

import { type QuickStartDef } from './types';

export const SETUP_GUIDES: QuickStartDef[] = [
  {
    defaultExpanded: true,
    icon: <KeyIcon />,
    steps: [
      {
        description: 'Enter your ReportPortal URL, API token, and project name.',
        link: {
          label: 'Go to ReportPortal settings',
          path: '/settings?tab=integrations&sub=reportportal',
        },
        title: 'Configure ReportPortal',
      },
      {
        description:
          'Click Fill historical data under Settings → Polling to import the configured History Range (default 180 days). Use Sync Now in the masthead for a quick 24h refresh.',
        link: { label: 'Go to Polling', path: '/settings?tab=polling' },
        title: 'Run initial history fill',
      },
      {
        description:
          'Map Jenkins job names to logical components so launches are grouped correctly.',
        link: { label: 'Go to Launchers', path: '/settings?tab=launchers' },
        title: 'Set up component mappings',
      },
      {
        description: 'Add Jira credentials to enable bug creation and linking from failures.',
        link: { label: 'Go to Jira settings', path: '/settings?tab=integrations&sub=jira' },
        optional: true,
        title: 'Configure Jira (optional)',
      },
      {
        description: 'Create a Slack or email subscription for automated daily digests.',
        link: { label: 'Go to Notifications', path: '/settings?tab=notifications' },
        optional: true,
        title: 'Set up notifications (optional)',
      },
    ],
    title: 'First-Time Setup',
  },
  {
    icon: <CheckCircleIcon />,
    steps: [
      {
        description:
          "Open the Dashboard to see today's launch status matrix. Red groups need attention.",
        link: { label: 'Go to Dashboard', path: '/' },
        title: 'Check the Dashboard',
      },
      {
        description:
          'Click a red group to see failed test items. Use the Failures page for a cross-launch view.',
        link: { label: 'Go to Failures', path: '/failures' },
        title: 'Review failures',
      },
      {
        description:
          'Classify defects (Product Bug, Automation Bug, etc.) and create/link Jira issues.',
        title: 'Triage untriaged items',
      },
      {
        description:
          'Click the "Acknowledge" button on the Dashboard to sign off that you reviewed today\'s results.',
        title: 'Acknowledge the review',
      },
    ],
    title: 'Daily Review Workflow',
  },
  {
    icon: <BellIcon />,
    steps: [
      {
        description: 'Go to Settings > Notification Subscriptions and click "New Subscription".',
        link: { label: 'Go to Notifications', path: '/settings?tab=notifications' },
        title: 'Create a subscription',
      },
      {
        description: 'Select which components this subscription covers, or leave empty for all.',
        title: 'Pick components',
      },
      {
        description: 'Enter a Slack webhook URL and/or email recipients.',
        title: 'Add channels',
      },
      {
        description: 'Choose when digests are sent (e.g., 7:00 AM on weekdays).',
        title: 'Set schedule',
      },
      {
        description: 'Use the "Test" button to send a preview notification.',
        title: 'Test it',
      },
    ],
    title: 'Setting Up Notifications',
  },
];
