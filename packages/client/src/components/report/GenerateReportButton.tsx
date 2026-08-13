import { useCallback, useMemo, useState } from 'react';

import {
  getDefaultConfig,
  getWeekBoundaries,
  type ReportConfig,
  type ReportTemplateName,
  validateDateRange,
} from '@cnv-monitor/shared';

import {
  Button,
  Content,
  DatePicker,
  ExpandableSection,
  Flex,
  FlexItem,
  HelperText,
  HelperTextItem,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalVariant,
  Stack,
  StackItem,
  Switch,
} from '@patternfly/react-core';
import { PlayIcon } from '@patternfly/react-icons';

import { useComponentFilter } from '../../context/ComponentFilterContext';
import { useProjectFilter } from '../../context/ProjectFilterContext';
import { useReportPollStatus } from '../../hooks/useReportPollStatus';

import { TemplateTiles } from './TemplateTiles';

const toDateStr = (date: Date): string => date.toISOString().split('T')[0];

type GenerateReportButtonProps = {
  pollStatusOverride?: ReturnType<typeof useReportPollStatus>;
};

export const GenerateReportButton = ({ pollStatusOverride }: GenerateReportButtonProps) => {
  const { selectedComponents } = useComponentFilter();
  const { selectedProjects } = useProjectFilter();
  const ownPollStatus = useReportPollStatus({ silent: true });
  const pollStatus = pollStatusOverride ?? ownPollStatus;
  const isRunning = pollStatus.status.status === 'running' || pollStatus.isStarting;

  const defaultRange = useMemo(() => {
    const { end, start } = getWeekBoundaries();
    return { end: toDateStr(end), start: toDateStr(start) };
  }, []);

  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [since, setSince] = useState(defaultRange.start);
  const [until, setUntil] = useState(defaultRange.end);
  const [config, setConfig] = useState(getDefaultConfig('full'));
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const rangeError = useMemo(() => validateDateRange(since, until), [since, until]);
  const components = useMemo(() => [...selectedComponents], [selectedComponents]);
  const projects = useMemo(() => [...selectedProjects], [selectedProjects]);

  const handleOpen = () => {
    setIsOpen(true);
    setStep(1);
    setSince(defaultRange.start);
    setUntil(defaultRange.end);
    setConfig(getDefaultConfig('full'));
    setAdvancedOpen(false);
  };

  const handleClose = () => setIsOpen(false);

  const handleTemplateSelect = (template: ReportTemplateName, templateConfig: ReportConfig) => {
    setConfig(templateConfig);
  };

  const handleSectionToggle = (key: keyof ReportConfig['sections']) => {
    setConfig(prev => ({
      ...prev,
      sections: { ...prev.sections, [key]: !prev.sections[key] },
      template: 'custom' as ReportTemplateName,
    }));
  };

  const handleGenerate = useCallback(() => {
    if (rangeError) return;
    setIsOpen(false);
    pollStatus
      .trigger({
        components: components.length > 0 ? components : undefined,
        config,
        projects: projects.length > 0 ? projects : undefined,
        since,
        until,
      })
      .catch(Boolean);
  }, [components, config, pollStatus, projects, rangeError, since, until]);

  const sectionLabels: Record<keyof ReportConfig['sections'], string> = {
    blockers: 'Blockers',
    commitTable: 'Commit tables',
    highlights: 'Highlights',
    prTable: 'PR tables',
    stats: 'Stats cards',
    taskSummary: 'Task summary',
    teamBreakdown: 'Team breakdown',
    ticketTable: 'Ticket tables',
    trends: 'Trends',
  };

  return (
    <>
      <Button icon={<PlayIcon />} isLoading={isRunning} variant="primary" onClick={handleOpen}>
        Generate Report
      </Button>

      <Modal
        className="app-report-generate-modal"
        isOpen={isOpen}
        variant={ModalVariant.large}
        onClose={handleClose}
      >
        <ModalHeader title={step === 1 ? 'Generate Team Report' : 'Choose Template'} />
        <ModalBody>
          {step === 1 && (
            <Stack hasGutter>
              <StackItem>
                <Content className="app-mb-sm" component="small">
                  Select the date range for the report.
                </Content>
                <Flex spaceItems={{ default: 'spaceItemsMd' }}>
                  <FlexItem>
                    <DatePicker
                      appendTo={() => document.body}
                      aria-label="Start date"
                      value={since}
                      onChange={(_e, val) => setSince(val)}
                    />
                  </FlexItem>
                  <FlexItem alignSelf={{ default: 'alignSelfCenter' }}>to</FlexItem>
                  <FlexItem>
                    <DatePicker
                      appendTo={() => document.body}
                      aria-label="End date"
                      value={until}
                      onChange={(_e, val) => setUntil(val)}
                    />
                  </FlexItem>
                </Flex>
              </StackItem>
              {rangeError && (
                <StackItem>
                  <HelperText>
                    <HelperTextItem variant="error">{rangeError}</HelperTextItem>
                  </HelperText>
                </StackItem>
              )}
              <StackItem>
                <HelperText>
                  <HelperTextItem>
                    {components.length > 0
                      ? `Will generate ${components.length} report${components.length > 1 ? 's' : ''}: ${components.join(', ')}`
                      : 'Will generate a report for all components'}
                  </HelperTextItem>
                </HelperText>
              </StackItem>
            </Stack>
          )}

          {step === 2 && (
            <Stack hasGutter>
              <StackItem>
                <Content className="app-mb-sm" component="small">
                  Pick a template to control which sections are included in the report.
                </Content>
                <TemplateTiles selected={config.template} onSelect={handleTemplateSelect} />
              </StackItem>
              <StackItem>
                <ExpandableSection
                  isExpanded={advancedOpen}
                  toggleText={advancedOpen ? 'Hide section toggles' : 'Fine-tune sections'}
                  onToggle={(_e, expanded) => setAdvancedOpen(expanded)}
                >
                  <div className="app-report-section-toggles">
                    {(Object.keys(sectionLabels) as (keyof ReportConfig['sections'])[]).map(key => (
                      <Switch
                        id={`section-${key}`}
                        isChecked={config.sections[key]}
                        key={key}
                        label={sectionLabels[key]}
                        onChange={() => handleSectionToggle(key)}
                      />
                    ))}
                  </div>
                </ExpandableSection>
              </StackItem>
            </Stack>
          )}
        </ModalBody>
        <ModalFooter>
          {step === 1 && (
            <>
              <Button isDisabled={Boolean(rangeError)} variant="primary" onClick={() => setStep(2)}>
                Next: Choose template
              </Button>
              <Button variant="link" onClick={handleClose}>
                Cancel
              </Button>
            </>
          )}
          {step === 2 && (
            <>
              <Button
                isDisabled={Boolean(rangeError) || isRunning}
                isLoading={isRunning}
                variant="primary"
                onClick={handleGenerate}
              >
                Generate
              </Button>
              <Button variant="secondary" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button variant="link" onClick={handleClose}>
                Cancel
              </Button>
            </>
          )}
        </ModalFooter>
      </Modal>
    </>
  );
};
