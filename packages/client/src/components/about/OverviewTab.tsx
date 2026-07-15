import { type PublicConfig } from '@cnv-monitor/shared';

import { Card, CardBody, Content, Flex, FlexItem, Label } from '@patternfly/react-core';

import { type AIStatus } from '../../api/ai';
import { type PollStatusResponse } from '../../api/poll';

import { AboutCoverageBanner } from './AboutCoverageBanner';
import { DataFlowDiagram } from './DataFlowDiagram';
import { IntegrationsGallery } from './IntegrationsGallery';
import { WhatsNewSection } from './WhatsNewSection';

type AboutStats = {
  launches: number;
  testItems: number;
  days: number;
};

type OverviewTabProps = {
  config: PublicConfig | undefined;
  pollStatus: PollStatusResponse | undefined;
  aiStatus: AIStatus | undefined;
  stats: AboutStats | undefined;
  isAdmin: boolean;
};

export const OverviewTab = ({ aiStatus, config, isAdmin, pollStatus, stats }: OverviewTabProps) => {
  const lookbackDays = config?.initialLookbackDays ?? 180;

  return (
    <div className="app-mt-lg">
      <AboutCoverageBanner
        configuredLookbackDays={lookbackDays}
        coverageDays={stats?.days ?? 0}
        isAdmin={isAdmin}
        launchCount={stats?.launches ?? 0}
      />

      <WhatsNewSection />

      <Content className="app-mb-md" component="h2">
        How it works
      </Content>
      <Card className="app-mb-lg">
        <CardBody>
          <DataFlowDiagram />
        </CardBody>
      </Card>

      <Flex
        alignItems={{ default: 'alignItemsCenter' }}
        className="app-mb-md"
        justifyContent={{ default: 'justifyContentSpaceBetween' }}
        spaceItems={{ default: 'spaceItemsSm' }}
      >
        <FlexItem>
          <Content className="app-mb-none" component="h2">
            Integrations
          </Content>
        </FlexItem>
        <FlexItem>
          <Label isCompact color="blue">
            Status from live config
          </Label>
        </FlexItem>
      </Flex>
      <IntegrationsGallery aiStatus={aiStatus} config={config} pollStatus={pollStatus} />
    </div>
  );
};
