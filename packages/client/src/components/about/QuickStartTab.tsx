import { type PublicConfig } from '@cnv-monitor/shared';

import { Content, Grid, GridItem } from '@patternfly/react-core';
import { useQuery } from '@tanstack/react-query';

import { fetchComponentMappings } from '../../api/componentMappings';

import { QUICK_START_GUIDES } from './quickStartData';
import { QuickStartGuide } from './QuickStartGuide';

type AboutStats = {
  launches: number;
  testItems: number;
  days: number;
};

type QuickStartTabProps = {
  config: PublicConfig | undefined;
  stats: AboutStats | undefined;
};

const FIRST_TIME_SETUP_TITLE = 'First-Time Setup';

export const QuickStartTab = ({ config, stats }: QuickStartTabProps) => {
  const { data: mappings } = useQuery({
    queryFn: fetchComponentMappings,
    queryKey: ['componentMappings'],
    staleTime: 60_000,
  });

  const firstTimeDone = [
    Boolean(config?.reportportalUrl),
    (stats?.launches ?? 0) > 0,
    (mappings?.mappings.length ?? 0) > 0,
    Boolean(config?.jiraEnabled),
    Boolean(config?.slackEnabled || config?.emailEnabled),
  ];

  return (
    <div className="app-mt-lg">
      <Content className="app-text-muted app-mb-md" component="p">
        Step-by-step guides for common workflows. First-time setup tracks progress from your live
        configuration and data.
      </Content>
      <Grid hasGutter>
        {QUICK_START_GUIDES.map(guide => (
          <GridItem key={guide.title} md={6} span={12}>
            <QuickStartGuide
              {...guide}
              stepDone={guide.title === FIRST_TIME_SETUP_TITLE ? firstTimeDone : undefined}
            />
          </GridItem>
        ))}
      </Grid>
    </div>
  );
};
