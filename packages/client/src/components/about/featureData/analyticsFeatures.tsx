import { BanIcon, ChartLineIcon, SearchIcon } from '@patternfly/react-icons';

import { type FeatureGroupProps } from '../FeatureCard';

export const TRENDS_ANALYTICS_GROUP: FeatureGroupProps = {
  features: [
    {
      capabilities: [
        '30-day trend charts',
        'Per-version trend breakdown',
        'Component-filtered views',
      ],
      description: 'Track pass rates over time by launch name or CNV version.',
      icon: <ChartLineIcon />,
      path: '/trends',
      title: 'Pass Rate Trends',
    },
    {
      capabilities: [
        'Color-coded cells (pass/fail/skip)',
        'Identify consistently failing tests',
        'Spot intermittent patterns',
      ],
      description: 'Visual grid showing failure patterns by test and date.',
      path: '/trends',
      title: 'Heatmap',
    },
    {
      capabilities: [
        'Top failing tests ranked by frequency',
        'Cluster reliability comparison',
        'Error message pattern grouping',
        'Defect type trends over time',
        'Failures by hour of day',
        'AI triage accuracy matrix',
      ],
      description:
        'Top failures, cluster reliability, error patterns, defect trends, hourly distribution, and AI triage accuracy.',
      path: '/trends',
      title: 'Advanced Analytics',
    },
    {
      capabilities: [
        'File tree browser across configured repos',
        'AI documentation generation and draft review',
        'Repo sync with progress tracking',
        'Quarantine management in a dedicated tab',
      ],
      description:
        'Browse mapped test repositories, generate documentation, and sync source trees.',
      icon: <SearchIcon />,
      path: '/test-explorer',
      title: 'Test Explorer',
    },
    {
      aiPowered: true,
      capabilities: [
        'Overview stats with SLA compliance and pass rate impact',
        'Quarantine velocity chart (new vs resolved over time)',
        'Component burden breakdown',
        'Aging heatmap with SLA progress bars',
        'Launch impact analysis',
        'Enriched detail drawer with run history and streak visualization',
        'Auto-unquarantine detection for tests passing consistently',
        'AI-powered fix PR detection',
        'Bulk resolve and SLA extension',
        'Slack notifications for SLA events',
      ],
      description:
        'Full quarantine management tab in Test Explorer with analytics, enriched data, and AI-powered fix detection.',
      icon: <BanIcon />,
      path: '/test-explorer?tab=quarantine',
      title: 'Quarantine Dashboard',
    },
  ],
  icon: <ChartLineIcon />,
  title: 'Trends & Analytics',
};
