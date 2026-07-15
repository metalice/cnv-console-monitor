import { type ReactNode } from 'react';

import { Content, Flex, FlexItem } from '@patternfly/react-core';
import {
  ArrowRightIcon,
  BellIcon,
  DatabaseIcon,
  ExclamationCircleIcon,
  FilterIcon,
  HomeIcon,
  ServerIcon,
  SyncAltIcon,
  WrenchIcon,
} from '@patternfly/react-icons';

type FlowNodeProps = {
  icon: ReactNode;
  label: string;
  sublabel: string;
};

const FlowNode = ({ icon, label, sublabel }: FlowNodeProps) => (
  <div className="app-about-flow-node">
    {icon}
    <strong>{label}</strong>
    <Content className="app-text-muted" component="small">
      {sublabel}
    </Content>
  </div>
);

type FlowPhaseProps = {
  icon: ReactNode;
  label: string;
  sublabel: string;
};

const FlowPhase = ({ icon, label, sublabel }: FlowPhaseProps) => (
  <div className="app-about-flow-phase">
    {icon}
    <strong>{label}</strong>
    <Content className="app-text-muted" component="small">
      {sublabel}
    </Content>
  </div>
);

export const DataFlowDiagram = () => (
  <div className="app-about-flow-wrap">
    <Flex
      alignItems={{ default: 'alignItemsCenter' }}
      className="app-about-flow"
      flexWrap={{ default: 'wrap' }}
      justifyContent={{ default: 'justifyContentCenter' }}
      spaceItems={{ default: 'spaceItemsMd' }}
    >
      <FlexItem>
        <FlowNode
          icon={<ServerIcon className="app-about-flow-icon" />}
          label="ReportPortal"
          sublabel="Test data source"
        />
      </FlexItem>
      <FlexItem>
        <ArrowRightIcon className="app-about-flow-arrow" />
      </FlexItem>
      <FlexItem>
        <div className="app-about-flow-pipeline">
          <Content className="app-about-flow-pipeline-label" component="small">
            Data pipeline
          </Content>
          <Flex
            alignItems={{ default: 'alignItemsCenter' }}
            flexWrap={{ default: 'wrap' }}
            justifyContent={{ default: 'justifyContentCenter' }}
            spaceItems={{ default: 'spaceItemsSm' }}
          >
            <FlexItem>
              <FlowPhase
                icon={<SyncAltIcon className="app-about-flow-phase-icon" />}
                label="1. Fetch / fill"
                sublabel="Scheduled poll or history fill"
              />
            </FlexItem>
            <FlexItem>
              <ArrowRightIcon className="app-about-flow-arrow-sm" />
            </FlexItem>
            <FlexItem>
              <FlowPhase
                icon={<ExclamationCircleIcon className="app-about-flow-phase-icon" />}
                label="2. Failed items"
                sublabel="Errors + defect types"
              />
            </FlexItem>
            <FlexItem>
              <ArrowRightIcon className="app-about-flow-arrow-sm" />
            </FlexItem>
            <FlexItem>
              <FlowPhase
                icon={<WrenchIcon className="app-about-flow-phase-icon" />}
                label="3. Enrich"
                sublabel="Jenkins component / tier"
              />
            </FlexItem>
          </Flex>
        </div>
      </FlexItem>
      <FlexItem>
        <ArrowRightIcon className="app-about-flow-arrow" />
      </FlexItem>
      <FlexItem>
        <FlowNode
          icon={<DatabaseIcon className="app-about-flow-icon" />}
          label="PostgreSQL"
          sublabel="Persistent storage"
        />
      </FlexItem>
      <FlexItem>
        <ArrowRightIcon className="app-about-flow-arrow" />
      </FlexItem>
      <FlexItem>
        <Flex direction={{ default: 'column' }} spaceItems={{ default: 'spaceItemsSm' }}>
          <FlexItem>
            <FlowNode
              icon={<HomeIcon className="app-about-flow-icon" />}
              label="Dashboard"
              sublabel="Web UI + filters"
            />
          </FlexItem>
          <FlexItem>
            <FlowNode
              icon={<BellIcon className="app-about-flow-icon" />}
              label="Notifications"
              sublabel="Slack & email"
            />
          </FlexItem>
          <FlexItem>
            <FlowNode
              icon={<FilterIcon className="app-about-flow-icon" />}
              label="Connection tests"
              sublabel="Settings health checks"
            />
          </FlexItem>
        </Flex>
      </FlexItem>
    </Flex>
    <Content className="app-text-muted app-about-flow-footnote" component="small">
      Use Settings → Polling → Fill historical data for long-range import. Use Test all connections
      to verify integrations without leaving Settings.
    </Content>
  </div>
);
