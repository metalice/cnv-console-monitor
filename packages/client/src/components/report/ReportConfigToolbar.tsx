import { type ReportConfig, type ReportSections } from '@cnv-monitor/shared';

import { Flex, FlexItem, Switch } from '@patternfly/react-core';

type ReportConfigToolbarProps = {
  config: ReportConfig;
  onChange: (config: ReportConfig) => void;
};

const SECTION_LABELS: Record<keyof ReportSections, string> = {
  blockers: 'Blockers',
  commitTable: 'Commits',
  highlights: 'Highlights',
  prTable: 'PRs',
  stats: 'Stats',
  taskSummary: 'Tasks',
  teamBreakdown: 'Team',
  ticketTable: 'Tickets',
  trends: 'Trends',
};

const SECTION_ORDER: (keyof ReportSections)[] = [
  'stats',
  'highlights',
  'taskSummary',
  'blockers',
  'teamBreakdown',
  'prTable',
  'ticketTable',
  'commitTable',
  'trends',
];

export const ReportConfigToolbar = ({ config, onChange }: ReportConfigToolbarProps) => {
  const toggle = (key: keyof ReportSections) => {
    onChange({
      ...config,
      sections: { ...config.sections, [key]: !config.sections[key] },
      template: 'custom',
    });
  };

  return (
    <div className="app-report-config-toolbar">
      <Flex
        alignItems={{ default: 'alignItemsCenter' }}
        className="app-report-config-toolbar-inner"
        flexWrap={{ default: 'wrap' }}
        spaceItems={{ default: 'spaceItemsMd' }}
      >
        {SECTION_ORDER.map(key => (
          <FlexItem key={key}>
            <Switch
              isChecked={config.sections[key]}
              label={SECTION_LABELS[key]}
              onChange={() => toggle(key)}
            />
          </FlexItem>
        ))}
      </Flex>
    </div>
  );
};
