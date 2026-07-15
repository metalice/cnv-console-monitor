import {
  CodeBranchIcon,
  CogIcon,
  ExclamationTriangleIcon,
  KeyIcon,
  ShieldAltIcon,
  SyncAltIcon,
  UserIcon,
} from '@patternfly/react-icons';

import { type FeatureGroupProps } from '../FeatureCard';

export const ADMINISTRATION_GROUP: FeatureGroupProps = {
  features: [
    {
      adminOnly: true,
      capabilities: [
        'ReportPortal, Jira, Jenkins, Smartsheet, GitHub/GitLab, Email, AI, Job Insight',
        'Test all connections from the Settings status banner',
        'Dashboard links and preferences',
        'Export/import settings',
      ],
      description: 'Configure all integrations and system behavior.',
      icon: <CogIcon />,
      path: '/settings?tab=integrations',
      title: 'Settings',
    },
    {
      adminOnly: true,
      capabilities: [
        'ReportPortal, Jira, Jenkins, GitHub, GitLab, Smartsheet, Job Insight',
        'Per-provider AI connection checks',
        'Per-repository Test Explorer checks',
        'Progress modal with pass/fail details',
      ],
      description: 'Run connection checks for every configured integration from Settings.',
      icon: <SyncAltIcon />,
      path: '/settings',
      title: 'Test All Connections',
    },
    {
      adminOnly: true,
      capabilities: [
        'Poll interval and history range',
        'Fill historical data without wiping the DB',
        'DB coverage vs configured range',
        'Recent pipeline run history',
      ],
      description: 'Configure poll interval and history lookback as a dedicated Settings tab.',
      icon: <SyncAltIcon />,
      path: '/settings?tab=polling',
      title: 'Polling Settings',
    },
    {
      adminOnly: true,
      capabilities: [
        'Configure History Range (e.g. 180 days)',
        'Fill historical data on new environments',
        'See current DB coverage vs configured range',
      ],
      description:
        'Import missing ReportPortal history into a new or incomplete database without deleting existing launches.',
      icon: <SyncAltIcon />,
      path: '/settings?tab=polling',
      title: 'Fill Historical Data',
    },
    {
      adminOnly: true,
      capabilities: [
        'Phase progress with ETA',
        'Cancel and resume individual phases',
        'Retry failed items',
        'Activity log with error details',
        'Health check and dry run',
      ],
      description: 'Monitor and control the data sync pipeline from the Settings status banner.',
      icon: <SyncAltIcon />,
      path: '/settings',
      title: 'Data Pipeline',
    },
    {
      adminOnly: true,
      capabilities: [
        'View all users',
        'Promote/demote admin roles',
        'Admin bootstrap for first-time setup',
      ],
      description: 'Manage user roles and admin access.',
      icon: <UserIcon />,
      path: '/settings?tab=users',
      title: 'User Management',
    },
    {
      capabilities: [
        'Create and revoke personal API tokens',
        'Scoped access for integrations and scripts',
      ],
      description: 'Create API tokens for programmatic access to the monitor.',
      icon: <KeyIcon />,
      path: '/settings?tab=tokens',
      title: 'Personal Tokens',
    },
    {
      adminOnly: true,
      capabilities: [
        'Add GitHub/GitLab repos',
        'Test repository connections',
        'Drive Test Explorer file trees',
      ],
      description: 'Map Git repos used by Test Explorer for docs and quarantine.',
      icon: <CodeBranchIcon />,
      path: '/settings?tab=repositories',
      title: 'Repositories',
    },
    {
      adminOnly: true,
      capabilities: [
        'Per-component report repository mapping',
        'GitHub and GitLab token-backed access',
      ],
      description: 'Configure GitHub and GitLab repos used when generating team reports.',
      icon: <CodeBranchIcon />,
      path: '/settings?tab=team-report',
      title: 'Team Report Repos',
    },
    {
      adminOnly: true,
      capabilities: [
        'Wipe & refetch all launch data (preserves settings/users)',
        'Reset all settings to defaults',
        'Typed confirmation before destructive actions',
      ],
      description: 'Destructive admin actions for data reset and settings wipe.',
      icon: <ExclamationTriangleIcon />,
      path: '/settings?tab=about',
      title: 'Danger Zone',
    },
  ],
  icon: <ShieldAltIcon />,
  title: 'Administration',
};
