import { useState } from 'react';

import {
  Alert,
  Button,
  Content,
  Flex,
  FlexItem,
  Form,
  FormGroup,
  FormHelperText,
  Switch,
  TextInput,
} from '@patternfly/react-core';
import { useMutation } from '@tanstack/react-query';

import { apiPost } from '../../api/client';

import type { SettingsSectionProps, TokenEditHandlers } from './types';

type TestResult = { success: boolean; message: string; url?: string };

type JobInsightSettingsProps = SettingsSectionProps & TokenEditHandlers;

export const JobInsightSettings = ({
  adminOnly,
  endTokenEdit,
  set,
  startTokenEdit,
  tokenEditing,
  val,
}: JobInsightSettingsProps) => {
  const [testMsg, setTestMsg] = useState<{ type: 'success' | 'danger'; text: string } | null>(null);

  const testMutation = useMutation({
    mutationFn: () => apiPost<TestResult>('/job-insight/test-connection', {}),
    onError: err =>
      setTestMsg({
        text: err instanceof Error ? err.message : 'Connection test failed',
        type: 'danger',
      }),
    onSuccess: result =>
      setTestMsg({
        text: result.message,
        type: result.success ? 'success' : 'danger',
      }),
  });

  return (
    <>
      <Content className="app-text-muted app-mb-md" component="small">
        Configure the external Jenkins Job Insight AI service for deep failure analysis. This
        service runs multi-model peer review on Jenkins build failures.
      </Content>
      <Form>
        <FormGroup fieldId="job-insight-url" label="Service URL">
          <Flex
            alignItems={{ default: 'alignItemsFlexEnd' }}
            spaceItems={{ default: 'spaceItemsSm' }}
          >
            <FlexItem className="app-flex-1">
              <TextInput
                id="job-insight-url"
                isDisabled={adminOnly}
                placeholder="https://jenkins-job-route-jenkins-job-insight.apps.example.com"
                value={val('jobInsight.url')}
                onChange={(_e, value) => set('jobInsight.url', value)}
              />
            </FlexItem>
            <FlexItem>
              <Button
                isDisabled={adminOnly || !val('jobInsight.url')}
                isLoading={testMutation.isPending}
                size="sm"
                variant="secondary"
                onClick={() => testMutation.mutate()}
              >
                Test Connection
              </Button>
            </FlexItem>
          </Flex>
          <FormHelperText>Base URL of the Jenkins Job Insight API endpoint.</FormHelperText>
          {testMsg && (
            <Alert
              isInline
              isPlain
              className="app-mt-sm"
              title={testMsg.text}
              variant={testMsg.type}
            />
          )}
        </FormGroup>
        <FormGroup fieldId="job-insight-user" label="Username">
          <TextInput
            id="job-insight-user"
            isDisabled={adminOnly}
            placeholder="your-username"
            value={val('jobInsight.user')}
            onChange={(_e, value) => set('jobInsight.user', value)}
          />
          <FormHelperText>Username for authenticating with the Job Insight service.</FormHelperText>
        </FormGroup>
        <FormGroup fieldId="job-insight-apikey" label="API Key">
          <TextInput
            id="job-insight-apikey"
            isDisabled={adminOnly}
            placeholder="API key or token"
            type={tokenEditing['jobInsight.apiKey'] ? 'text' : 'password'}
            value={val('jobInsight.apiKey')}
            onBlur={() => endTokenEdit('jobInsight.apiKey')}
            onChange={(_e, value) => set('jobInsight.apiKey', value)}
            onFocus={() => startTokenEdit('jobInsight.apiKey')}
          />
          <FormHelperText>
            API key for the Job Insight service. Used with username for Basic auth, or alone as
            Bearer token.
          </FormHelperText>
        </FormGroup>
        <FormGroup fieldId="job-insight-provider" label="Default AI Provider">
          <TextInput
            id="job-insight-provider"
            isDisabled={adminOnly}
            placeholder="claude"
            value={val('jobInsight.defaultProvider')}
            onChange={(_e, value) => set('jobInsight.defaultProvider', value)}
          />
          <FormHelperText>
            AI provider used for analysis (e.g., claude, openai, gemini).
          </FormHelperText>
        </FormGroup>
        <FormGroup fieldId="job-insight-model" label="Default AI Model">
          <TextInput
            id="job-insight-model"
            isDisabled={adminOnly}
            placeholder="claude-opus-4-6[1m]"
            value={val('jobInsight.defaultModel')}
            onChange={(_e, value) => set('jobInsight.defaultModel', value)}
          />
          <FormHelperText>Specific model to use for the analysis requests.</FormHelperText>
        </FormGroup>
        <FormGroup fieldId="job-insight-auto" label="Auto-Analyze Failed Launches">
          <Switch
            id="job-insight-auto"
            isChecked={val('jobInsight.autoAnalyze') === 'true'}
            isDisabled={adminOnly}
            label="Automatically run deep analysis on failed launches after each poll"
            onChange={(_e, checked) => set('jobInsight.autoAnalyze', String(checked))}
          />
          <FormHelperText>
            When enabled, failed launches with Jenkins artifacts will be automatically analyzed
            after each pipeline run (max 5 per cycle).
          </FormHelperText>
        </FormGroup>
      </Form>
    </>
  );
};
