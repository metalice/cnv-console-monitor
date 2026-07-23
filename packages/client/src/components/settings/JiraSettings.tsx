import React, { useCallback, useMemo, useState } from 'react';

import {
  Alert,
  Button,
  Content,
  Flex,
  FlexItem,
  Form,
  FormGroup,
  FormHelperText,
  Label,
  LabelGroup,
  TextInput,
} from '@patternfly/react-core';
import { PlusCircleIcon } from '@patternfly/react-icons';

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
  const [newProjectKey, setNewProjectKey] = useState('');

  const selectedProjects = useMemo(() => {
    const raw = val('jira.projectKeys');
    try {
      const parsed: unknown = JSON.parse(raw || '[]');
      if (Array.isArray(parsed)) {
        return parsed.filter((item): item is string => typeof item === 'string');
      }
    } catch {
      /* Ignore parse errors */
    }
    const singleKey = val('jira.projectKey');
    return singleKey ? [singleKey] : [];
  }, [val]);

  const suggestedKeys = useMemo(
    () => jiraProjectSelectOptions.map(opt => opt.value),
    [jiraProjectSelectOptions],
  );

  const persistProjects = useCallback(
    (keys: string[]) => {
      set('jira.projectKeys', JSON.stringify(keys));
      if (keys.length > 0) {
        set('jira.projectKey', keys[0]);
      }
    },
    [set],
  );

  const handleAddProject = useCallback(() => {
    const key = newProjectKey.trim().toUpperCase();
    if (!key || selectedProjects.includes(key)) return;
    persistProjects([...selectedProjects, key]);
    setNewProjectKey('');
  }, [newProjectKey, selectedProjects, persistProjects]);

  const handleRemoveProject = useCallback(
    (key: string) => {
      persistProjects(selectedProjects.filter(existing => existing !== key));
    },
    [selectedProjects, persistProjects],
  );

  const handleSelectSuggested = useCallback(
    (key: string) => {
      if (selectedProjects.includes(key)) return;
      persistProjects([...selectedProjects, key]);
    },
    [selectedProjects, persistProjects],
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
          {jiraMetaErrors.length > 0 && (
            <Alert
              isInline
              isPlain
              className="app-mb-sm"
              title="Could not auto-discover Jira projects"
              variant="warning"
            >
              {jiraMetaErrors.map(err => (
                <Content component="p" key={err}>
                  {err}
                </Content>
              ))}
            </Alert>
          )}
          {selectedProjects.length > 0 && (
            <LabelGroup categoryName="Active" className="app-mb-sm">
              {selectedProjects.map((key, idx) => (
                <Label
                  color={idx === 0 ? 'blue' : 'grey'}
                  key={key}
                  onClose={adminOnly ? undefined : () => handleRemoveProject(key)}
                >
                  {key}
                  {idx === 0 && ' (primary)'}
                </Label>
              ))}
            </LabelGroup>
          )}
          <Flex
            alignItems={{ default: 'alignItemsFlexEnd' }}
            spaceItems={{ default: 'spaceItemsSm' }}
          >
            <FlexItem className="app-flex-1">
              <TextInput
                id="jira-projects"
                isDisabled={adminOnly}
                placeholder="Type a project key (e.g. CNV)"
                value={newProjectKey}
                onChange={(_e, value) => setNewProjectKey(value.toUpperCase())}
                onKeyDown={e => e.key === 'Enter' && handleAddProject()}
              />
            </FlexItem>
            <FlexItem>
              <Button
                icon={<PlusCircleIcon />}
                isDisabled={adminOnly || !newProjectKey.trim()}
                size="sm"
                variant="secondary"
                onClick={handleAddProject}
              >
                Add
              </Button>
            </FlexItem>
          </Flex>
          {suggestedKeys.length > 0 && (
            <Flex
              className="app-mt-xs"
              flexWrap={{ default: 'wrap' }}
              spaceItems={{ default: 'spaceItemsXs' }}
            >
              {suggestedKeys
                .filter(key => !selectedProjects.includes(key))
                .slice(0, 10)
                .map(key => (
                  <FlexItem key={key}>
                    <Button
                      icon={<PlusCircleIcon />}
                      isDisabled={adminOnly}
                      size="sm"
                      variant="link"
                      onClick={() => handleSelectSuggested(key)}
                    >
                      {key}
                    </Button>
                  </FlexItem>
                ))}
            </Flex>
          )}
          <FormHelperText>
            Add Jira project keys to monitor. The first is primary. Type and press Enter or click
            Add.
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
