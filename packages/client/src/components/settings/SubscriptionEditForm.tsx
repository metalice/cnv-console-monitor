import { useMemo, useState } from 'react';

import { type EnrichedComponent, type Subscription } from '@cnv-monitor/shared';

import {
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  ExpandableSection,
  Label,
  TextInput,
} from '@patternfly/react-core';

import { ComponentMultiSelect } from '../common/ComponentMultiSelect';
import { SearchableMultiSelect } from '../common/SearchableMultiSelect';

import { ScheduleEditor } from './ScheduleEditor';
import { SubscriptionReminderFields } from './SubscriptionReminderFields';

type SubscriptionEditFormProps = {
  sub: Subscription;
  availableComponents: string[];
  availableProjects: string[];
  enrichedComponents: EnrichedComponent[];
  onUpdate: (data: Partial<Subscription>) => void;
  onClose: () => void;
};

export const SubscriptionEditForm = ({
  availableComponents,
  availableProjects,
  enrichedComponents,
  onClose,
  onUpdate,
  sub,
}: SubscriptionEditFormProps) => {
  const [draft, setDraft] = useState<Partial<Subscription>>({});
  const isTeamReport = sub.type === 'team_report';

  const currentProjects = useMemo(
    () => draft.projects ?? sub.projects,
    [draft.projects, sub.projects],
  );
  const filteredComponents = useMemo(() => {
    if (currentProjects.length === 0) return availableComponents;
    const projectSet = new Set(currentProjects);
    return enrichedComponents
      .filter(comp => comp.projects.some(proj => projectSet.has(proj)))
      .map(comp => comp.name);
  }, [currentProjects, availableComponents, enrichedComponents]);

  const handleSave = () => {
    onUpdate(draft);
    onClose();
  };

  return (
    <ExpandableSection isDetached isExpanded className="app-mt-md" toggleText="Edit subscription">
      <div className="app-sub-edit-form">
        <DescriptionList isCompact isHorizontal columnModifier={{ default: '1Col' }}>
          <DescriptionListGroup>
            <DescriptionListTerm>Type</DescriptionListTerm>
            <DescriptionListDescription>
              <Label isCompact color={isTeamReport ? 'purple' : 'blue'}>
                {isTeamReport ? 'Team Report' : 'Test'}
              </Label>
            </DescriptionListDescription>
          </DescriptionListGroup>
          <DescriptionListGroup>
            <DescriptionListTerm>Name</DescriptionListTerm>
            <DescriptionListDescription>
              <TextInput
                aria-label="Subscription name"
                value={draft.name ?? sub.name}
                onChange={(_e, value) => setDraft(prev => ({ ...prev, name: value }))}
              />
            </DescriptionListDescription>
          </DescriptionListGroup>
          {availableProjects.length > 0 && (
            <DescriptionListGroup>
              <DescriptionListTerm>Projects</DescriptionListTerm>
              <DescriptionListDescription>
                <SearchableMultiSelect
                  id={`sub-proj-edit-${sub.id}`}
                  options={availableProjects}
                  selected={new Set<string>(currentProjects)}
                  onChange={selected => setDraft(prev => ({ ...prev, projects: [...selected] }))}
                />
              </DescriptionListDescription>
            </DescriptionListGroup>
          )}
          <DescriptionListGroup>
            <DescriptionListTerm>Components</DescriptionListTerm>
            <DescriptionListDescription>
              <ComponentMultiSelect
                id={`sub-comp-edit-${sub.id}`}
                options={filteredComponents}
                selected={new Set<string>(draft.components ?? sub.components)}
                onChange={selected => setDraft(prev => ({ ...prev, components: [...selected] }))}
              />
            </DescriptionListDescription>
          </DescriptionListGroup>
          {isTeamReport ? (
            <>
              <DescriptionListGroup>
                <DescriptionListTerm>Team Report Slack</DescriptionListTerm>
                <DescriptionListDescription>
                  <TextInput
                    aria-label="Team Report Slack Webhook"
                    placeholder="https://hooks.slack.com/..."
                    value={draft.teamReportSlackWebhook ?? sub.teamReportSlackWebhook ?? ''}
                    onChange={(_e, value) =>
                      setDraft(prev => ({ ...prev, teamReportSlackWebhook: value }))
                    }
                  />
                </DescriptionListDescription>
              </DescriptionListGroup>
              <DescriptionListGroup>
                <DescriptionListTerm>Team Report Email</DescriptionListTerm>
                <DescriptionListDescription>
                  <TextInput
                    aria-label="Team Report Email Recipients"
                    placeholder="a@b.com, c@d.com"
                    value={
                      draft.teamReportEmailRecipients !== undefined
                        ? draft.teamReportEmailRecipients.join(', ')
                        : sub.teamReportEmailRecipients.join(', ')
                    }
                    onChange={(_e, value) =>
                      setDraft(prev => ({
                        ...prev,
                        teamReportEmailRecipients: value
                          .split(',')
                          .map(addr => addr.trim())
                          .filter(Boolean),
                      }))
                    }
                  />
                </DescriptionListDescription>
              </DescriptionListGroup>
            </>
          ) : (
            <>
              <DescriptionListGroup>
                <DescriptionListTerm>Slack Webhook</DescriptionListTerm>
                <DescriptionListDescription>
                  <TextInput
                    aria-label="Slack Webhook"
                    placeholder="https://hooks.slack.com/..."
                    value={draft.slackWebhook ?? sub.slackWebhook ?? ''}
                    onChange={(_e, value) => setDraft(prev => ({ ...prev, slackWebhook: value }))}
                  />
                </DescriptionListDescription>
              </DescriptionListGroup>
              <DescriptionListGroup>
                <DescriptionListTerm>Jira Webhook</DescriptionListTerm>
                <DescriptionListDescription>
                  <TextInput
                    aria-label="Jira Webhook"
                    placeholder="https://hooks.slack.com/..."
                    value={draft.jiraWebhook ?? sub.jiraWebhook ?? ''}
                    onChange={(_e, value) => setDraft(prev => ({ ...prev, jiraWebhook: value }))}
                  />
                </DescriptionListDescription>
              </DescriptionListGroup>
              <DescriptionListGroup>
                <DescriptionListTerm>Email Recipients</DescriptionListTerm>
                <DescriptionListDescription>
                  <TextInput
                    aria-label="Email Recipients"
                    placeholder="a@b.com, c@d.com"
                    value={
                      draft.emailRecipients !== undefined
                        ? draft.emailRecipients.join(', ')
                        : sub.emailRecipients.join(', ')
                    }
                    onChange={(_e, value) =>
                      setDraft(prev => ({
                        ...prev,
                        emailRecipients: value
                          .split(',')
                          .map(addr => addr.trim())
                          .filter(Boolean),
                      }))
                    }
                  />
                </DescriptionListDescription>
              </DescriptionListGroup>
            </>
          )}
        </DescriptionList>

        <ScheduleEditor
          schedule={
            isTeamReport
              ? (draft.teamReportSchedule ?? sub.teamReportSchedule ?? '0 9 * * 1')
              : (draft.schedule ?? sub.schedule)
          }
          subId={sub.id}
          timezone={sub.timezone}
          onScheduleChange={schedule =>
            setDraft(prev => ({
              ...prev,
              ...(isTeamReport ? { teamReportSchedule: schedule } : { schedule }),
            }))
          }
          onTimezoneChange={timezone => setDraft(prev => ({ ...prev, timezone }))}
        />

        <SubscriptionReminderFields
          draft={draft}
          isHidden={isTeamReport}
          sub={sub}
          onCancel={onClose}
          onDraftChange={setDraft}
          onSave={handleSave}
        />
      </div>
    </ExpandableSection>
  );
};
