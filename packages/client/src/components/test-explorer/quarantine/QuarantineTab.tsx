import { useState } from 'react';

import type { QuarantineRecord } from '@cnv-monitor/shared';

import { Content, Grid, GridItem, PageSection } from '@patternfly/react-core';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { resolveQuarantineApi } from '../../../api/quarantine';
import { useProjectFilter } from '../../../context/ProjectFilterContext';

import { AutoUnquarantineBanner } from './AutoUnquarantineBanner';
import { DetectionBanner } from './DetectionBanner';
import { QuarantineByComponent } from './QuarantineByComponent';
import { QuarantineByLaunch } from './QuarantineByLaunch';
import { QuarantineDetailDrawer } from './QuarantineDetailDrawer';
import { QuarantineOverview } from './QuarantineOverview';
import { QuarantineVelocityChart } from './QuarantineVelocityChart';
import { SkipAnalysisSection } from './SkipAnalysisSection';
import { SkipInsights } from './SkipInsights';

type QuarantineTabProps = {
  component?: string;
};

export const QuarantineTab = ({ component }: QuarantineTabProps) => {
  const { selectedProject } = useProjectFilter();
  const [selectedRecord, setSelectedRecord] = useState<QuarantineRecord | null>(null);
  const [selectedComponent, setSelectedComponent] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const resolveMutation = useMutation({
    mutationFn: (id: string) =>
      resolveQuarantineApi(id, {
        fixDescription: 'Auto-unquarantined — test passing consistently',
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['quarantines'] });
      void queryClient.invalidateQueries({ queryKey: ['quarantineStats'] });
      void queryClient.invalidateQueries({ queryKey: ['autoUnquarantineCandidates'] });
    },
  });

  return (
    <QuarantineDetailDrawer
      selectedId={selectedRecord?.id ?? null}
      selectedRecord={selectedRecord}
      onClose={() => setSelectedRecord(null)}
    >
      <PageSection>
        <Content className="app-mb-md" component="h2">
          Quarantine & Skip Analysis
        </Content>
        <Content className="app-text-muted app-mb-md" component="small">
          Manage quarantined tests, track SLA compliance, and analyze environment-dependent skips
        </Content>
        <DetectionBanner />
        <AutoUnquarantineBanner onResolve={id => resolveMutation.mutate(id)} />
        <QuarantineOverview component={component} project={selectedProject} />
      </PageSection>

      <PageSection>
        <Grid hasGutter>
          <GridItem md={6} span={12}>
            <QuarantineByComponent
              project={selectedProject}
              selectedComponent={selectedComponent}
              onSelectComponent={setSelectedComponent}
            />
          </GridItem>
          <GridItem md={6} span={12}>
            <QuarantineVelocityChart component={component} project={selectedProject} />
          </GridItem>
        </Grid>
      </PageSection>

      <PageSection>
        <SkipAnalysisSection component={selectedComponent ?? component} project={selectedProject} />
      </PageSection>

      <PageSection>
        <Grid hasGutter>
          <GridItem md={7} span={12}>
            <SkipInsights component={selectedComponent ?? component} project={selectedProject} />
          </GridItem>
          <GridItem md={5} span={12}>
            <QuarantineByLaunch componentFilter={selectedComponent} />
          </GridItem>
        </Grid>
      </PageSection>
    </QuarantineDetailDrawer>
  );
};
