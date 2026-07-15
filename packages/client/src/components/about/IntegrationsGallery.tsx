import { type PublicConfig } from '@cnv-monitor/shared';

import { Gallery, GalleryItem } from '@patternfly/react-core';
import {
  BellIcon,
  BugIcon,
  CalendarAltIcon,
  CodeBranchIcon,
  EnvelopeIcon,
  MagicIcon,
  RobotIcon,
  ServerIcon,
  SyncAltIcon,
  TableIcon,
} from '@patternfly/react-icons';

import { type AIStatus } from '../../api/ai';
import { type PollStatusResponse } from '../../api/poll';

import { IntegrationCard } from './IntegrationCard';

type IntegrationsGalleryProps = {
  config: PublicConfig | undefined;
  pollStatus: PollStatusResponse | undefined;
  aiStatus: AIStatus | undefined;
};

export const IntegrationsGallery = ({ aiStatus, config, pollStatus }: IntegrationsGalleryProps) => {
  const jenkinsConnected =
    Boolean(config?.jenkinsEnabled) || (pollStatus != null && pollStatus.enrichment.success > 0);

  return (
    <Gallery hasGutter minWidths={{ default: '250px' }}>
      <GalleryItem>
        <IntegrationCard
          connected={Boolean(config?.reportportalUrl)}
          description="Test execution data source. Launches, test items, defect types, and logs."
          icon={<ServerIcon />}
          name="ReportPortal"
          settingsPath="/settings?tab=integrations&sub=reportportal"
        />
      </GalleryItem>
      <GalleryItem>
        <IntegrationCard
          connected={jenkinsConnected}
          description="Build enrichment. Maps launches to teams, components, and tiers."
          icon={<SyncAltIcon />}
          name="Jenkins"
          settingsPath="/settings?tab=integrations&sub=jenkins"
        />
      </GalleryItem>
      <GalleryItem>
        <IntegrationCard
          connected={Boolean(config?.jiraEnabled)}
          description="Bug tracking. Create and link issues directly from test failures."
          icon={<BugIcon />}
          name="Jira"
          settingsPath="/settings?tab=integrations&sub=jira"
        />
      </GalleryItem>
      <GalleryItem>
        <IntegrationCard
          connected={Boolean(config?.slackEnabled)}
          description="Team notifications. Daily digests, reminders, and pipeline alerts."
          icon={<BellIcon />}
          name="Slack"
          settingsPath="/settings?tab=notifications"
        />
      </GalleryItem>
      <GalleryItem>
        <IntegrationCard
          connected={Boolean(config?.emailEnabled)}
          description="Email digests. HTML reports sent on schedule."
          icon={<EnvelopeIcon />}
          name="Email"
          settingsPath="/settings?tab=integrations&sub=email"
        />
      </GalleryItem>
      <GalleryItem>
        <IntegrationCard
          connected={Boolean(aiStatus?.enabled)}
          description="Intelligent analysis. Failure analysis, smart triage, changelogs, and natural language search."
          icon={<RobotIcon />}
          name="AI"
          settingsPath="/settings?tab=integrations&sub=ai"
        />
      </GalleryItem>
      <GalleryItem>
        <IntegrationCard
          connected={Boolean(config?.gitEnabled)}
          description="GitHub and GitLab tokens for Test Explorer sync and repository trees."
          icon={<CodeBranchIcon />}
          name="Git"
          settingsPath="/settings?tab=integrations&sub=git"
        />
      </GalleryItem>
      <GalleryItem>
        <IntegrationCard
          connected={Boolean(config?.smartsheetEnabled)}
          description="Release sheet data for CNV versions and changelog workflows."
          icon={<TableIcon />}
          name="Smartsheet"
          settingsPath="/settings?tab=integrations&sub=smartsheet"
        />
      </GalleryItem>
      <GalleryItem>
        <IntegrationCard
          connected={Boolean(config?.jobInsightEnabled)}
          description="Deep multi-model failure analysis with peer review via Jenkins Job Insight."
          icon={<MagicIcon />}
          name="Job Insight"
          settingsPath="/settings?tab=integrations&sub=job-insight"
        />
      </GalleryItem>
      <GalleryItem>
        <IntegrationCard
          connected={Boolean(config?.productPagesEnabled)}
          description="Release milestones and GA dates for CNV versions."
          icon={<CalendarAltIcon />}
          name="Product Pages"
          settingsPath="/releases"
        />
      </GalleryItem>
    </Gallery>
  );
};
