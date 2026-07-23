import React, { useCallback, useMemo } from 'react';

import {
  Alert,
  Button,
  Content,
  Flex,
  FlexItem,
  Form,
  FormGroup,
  FormHelperText,
  TextInput,
} from '@patternfly/react-core';

import { SearchableMultiSelect } from '../common/SearchableMultiSelect';
import { SearchableSelect, type SearchableSelectOption } from '../common/SearchableSelect';

import type { AlertMessage, SettingsSectionProps, TokenEditHandlers } from './types';

type JiraSettingsProps = SettingsSectionProps &
  TokenEditHandlers & {
    jiraEnabled: boolean;
    jiraMetaErrors: string[];
    jiraProjectSelectOptions: SearchableSelectOption[];
    issueTypeSelectOptions: SearchableSelectOption[];
    jiraTestMsg: AlertMessage | null;
    onTokenChange: (value: string) => void;
    onTestConnection: () => void;
    isTestPending: boolean;
  };

export const JiraSettings = ({
  adminOnly,
  endTokenEdit,
  issueTypeSelectOptions,
  isTestPending,
  jiraMetaErrors,
  jiraProjectSelectOptions,
  jiraTestMsg,
  onTestConnection,
  onTokenChange,
  set,
  startTokenEdit,
  tokenEditing,
  val,
}: JiraSettingsProps) => {
  const projectOptions = useMemo(
    () => jiraProjectSelectOptions.map(opt => opt.value),
    [jiraProjectSelectOptions],
  );

  const selectedProjects = useMemo(() => {
    const raw = val('jira.projectKeys');
    try {
      const parsed: unknown = JSON.parse(raw || '[]');
      if (Array.isArray(parsed)) {
        return new Set(parsed.filter((item): item is string => typeof item === 'string'));
      }
    } catch {
      /* Ignore parse errors */
    }
    const singleKey = val('jira.projectKey');
    return singleKey ? new Set([singleKey]) : new Set<string>();
  }, [val]);

  const handleProjectsChange = useCallback(
    (selected: Set<string>) => {
      const keys = [...selected];
      set('jira.projectKeys', JSON.stringify(keys));
      if (keys.length > 0) {
        set('jira.projectKey', keys[0]);
      }
    },
    [set],
  );

  return (
    <>
      <Content className="app-text-muted app-mb-md" component="small">
        Jira Cloud integration. Create an API token at id.atlassian.com &gt; Security &gt; API
        tokens.
      </Content>
      <Form>
        <FormGroup fieldId="jira-url" label="URL">
          <TextInput
            id="jira-url"
            isDisabled={adminOnly}
            placeholder="https://redhat.atlassian.net"
            value={val('jira.url')}
            onChange={(_e, value) => set('jira.url', value)}
          />
        </FormGroup>
        <FormGroup fieldId="jira-email" label="Email">
          <TextInput
            id="jira-email"
            isDisabled={adminOnly}
            placeholder="you@redhat.com"
            value={val('jira.email')}
            onChange={(_e, value) => set('jira.email', value)}
          />
        </FormGroup>
        <FormGroup fieldId="jira-token" label="API Token">
          <Flex
            alignItems={{ default: 'alignItemsFlexEnd' }}
            spaceItems={{ default: 'spaceItemsSm' }}
          >
            <FlexItem className="app-flex-1">
              <TextInput
                id="jira-token"
                isDisabled={adminOnly}
                placeholder="API token"
                type={tokenEditing['jira.token'] ? 'text' : 'password'}
                value={val('jira.token')}
                onBlur={() => endTokenEdit('jira.token')}
                onChange={(_e, value) => onTokenChange(value)}
                onFocus={() => startTokenEdit('jira.token')}
              />
            </FlexItem>
            <FlexItem>
              <Button
                isDisabled={adminOnly}
                isLoading={isTestPending}
                size="sm"
                variant="secondary"
                onClick={onTestConnection}
              >
                Test Connection
              </Button>
            </FlexItem>
          </Flex>
          {jiraTestMsg && (
            <Alert
              isInline
              isPlain
              className="app-mt-sm"
              title={jiraTestMsg.text}
              variant={jiraTestMsg.type}
            />
          )}
        </FormGroup>
        <FormGroup fieldId="jira-projects" label="Projects">
          <SearchableMultiSelect
            id="jira-projects"
            isDisabled={adminOnly}
            options={projectOptions}
            placeholder="Select projects"
            selected={selectedProjects}
            onChange={handleProjectsChange}
          />
          {projectOptions.length === 0 && jiraMetaErrors.length > 0 && (
            <Alert isInline className="app-mt-sm" title="Project list is empty" variant="warning">
              {jiraMetaErrors.map(err => (
                <Content component="p" key={err}>
                  {err}
                </Content>
              ))}
            </Alert>
          )}
          <FormHelperText>
            Select one or more Jira projects to monitor. The first project is the primary.
          </FormHelperText>
        </FormGroup>
        <FormGroup fieldId="jira-type" label="Issue Type">
          <SearchableSelect
            id="jira-type"
            isDisabled={adminOnly}
            options={issueTypeSelectOptions}
            placeholder="Select issue type"
            value={val('jira.issueType')}
            onChange={value => set('jira.issueType', value)}
          />
        </FormGroup>
      </Form>
    </>
  );
};
