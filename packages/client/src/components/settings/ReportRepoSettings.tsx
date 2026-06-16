import { useEffect, useMemo, useState } from 'react';

import { type CreateReportRepo, type PublicConfig, type ReportRepo } from '@cnv-monitor/shared';

import {
  Alert,
  Button,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Content,
  EmptyState,
  EmptyStateBody,
  Flex,
  FlexItem,
  Form,
  FormGroup,
  FormSection,
  HelperText,
  HelperTextItem,
  Label,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalVariant,
  Switch,
  TextInput,
} from '@patternfly/react-core';
import { GithubIcon, GitlabIcon, PlusCircleIcon, RepositoryIcon } from '@patternfly/react-icons';
import { Table, Tbody, Td, Th, Thead, Tr } from '@patternfly/react-table';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiFetch } from '../../api/client';
import {
  createReportRepoApi,
  deleteReportRepoApi,
  fetchReportRepos,
  updateReportRepoApi,
} from '../../api/reportRepoConfig';
import { useComponentFilter } from '../../context/ComponentFilterContext';
import { SearchableSelect } from '../common/SearchableSelect';

const FIVE_MINUTES_MS = 5 * 60 * 1000;

type FormState = {
  component: string;
  enabled: boolean;
  name: string;
  project: string;
  url: string;
};

const EMPTY_FORM: FormState = {
  component: '',
  enabled: true,
  name: '',
  project: '',
  url: '',
};

const RepoFormModal = ({
  availableComponents,
  enrichedComponents,
  error,
  initial,
  isOpen,
  isPending,
  mode,
  onClose,
  onSave,
}: {
  availableComponents: string[];
  enrichedComponents: { name: string; projects: string[] }[];
  error?: string;
  initial: FormState;
  isOpen: boolean;
  isPending: boolean;
  mode: 'add' | 'edit';
  onClose: () => void;
  onSave: (data: FormState) => void;
}) => {
  const [form, setForm] = useState(initial);

  const { data: config } = useQuery({
    queryFn: () => apiFetch<PublicConfig>('/config'),
    queryKey: ['config'],
    staleTime: FIVE_MINUTES_MS,
  });

  const availableProjects = useMemo(
    () => config?.jiraProjectKeys ?? (config?.jiraProjectKey ? [config.jiraProjectKey] : []),
    [config],
  );

  const filteredComponents = useMemo(() => {
    if (!form.project) return availableComponents;
    return enrichedComponents
      .filter(comp => comp.projects.includes(form.project))
      .map(comp => comp.name);
  }, [form.project, availableComponents, enrichedComponents]);

  useEffect(() => {
    if (isOpen) setForm(initial);
  }, [isOpen, initial]);

  const updateField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm(prev => ({ ...prev, [key]: value }));
  };

  const handleProjectChange = (project: string) => {
    setForm(prev => ({ ...prev, component: '', project }));
  };

  const canSubmit = form.name.trim() && form.url.trim() && form.component;
  const isGitHub = form.url.includes('github.com');
  const title = mode === 'add' ? 'Add Repository' : 'Edit Repository';
  const description =
    'Paste a GitHub or GitLab URL. Provider is auto-detected. Authentication uses the global token from Integrations.';

  return (
    <Modal isOpen={isOpen} variant={ModalVariant.medium} onClose={onClose}>
      <ModalHeader description={description} title={title} />
      <ModalBody>
        <Form isHorizontal>
          <FormSection title="Repository" titleElement="h3">
            <FormGroup isRequired fieldId="wr-url" label="Repository URL">
              <TextInput
                isRequired
                id="wr-url"
                placeholder="https://github.com/kubevirt-ui/kubevirt-plugin"
                value={form.url}
                onChange={(_e, val) => updateField('url', val)}
              />
              <HelperText>
                <HelperTextItem>
                  {form.url
                    ? `Detected: ${isGitHub ? 'GitHub' : 'GitLab'}`
                    : 'Paste a GitHub or GitLab repository URL.'}
                </HelperTextItem>
              </HelperText>
            </FormGroup>

            <FormGroup isRequired fieldId="wr-name" label="Display Name">
              <TextInput
                isRequired
                id="wr-name"
                placeholder="e.g., KubeVirt Plugin"
                value={form.name}
                onChange={(_e, val) => updateField('name', val)}
              />
            </FormGroup>
          </FormSection>

          <FormSection title="Scope" titleElement="h3">
            {availableProjects.length > 0 && (
              <FormGroup fieldId="wr-project" label="Project">
                <SearchableSelect
                  id="wr-project"
                  options={[
                    { label: 'All projects', value: '' },
                    ...availableProjects.map(proj => ({ label: proj, value: proj })),
                  ]}
                  placeholder="All projects"
                  value={form.project}
                  onChange={val => handleProjectChange(val)}
                />
                <HelperText>
                  <HelperTextItem>
                    Optionally scope this repository to a Jira project.
                  </HelperTextItem>
                </HelperText>
              </FormGroup>
            )}
            <FormGroup isRequired fieldId="wr-component" label="Component">
              <SearchableSelect
                id="wr-component"
                options={filteredComponents.map(comp => ({ label: comp, value: comp }))}
                placeholder="Select a component..."
                value={form.component}
                onChange={val => updateField('component', val)}
              />
              <HelperText>
                <HelperTextItem>
                  When you filter the team report by component, only repos assigned to that
                  component will be polled.
                </HelperTextItem>
              </HelperText>
            </FormGroup>

            <FormGroup fieldId="wr-enabled" label="Enabled">
              <Switch
                id="wr-enabled"
                isChecked={form.enabled}
                label="Active"
                onChange={(_e, checked) => updateField('enabled', checked)}
              />
            </FormGroup>
          </FormSection>

          {error && (
            <Alert isInline className="app-mt-md" title="Failed to save" variant="danger">
              {error}
            </Alert>
          )}
        </Form>
      </ModalBody>
      <ModalFooter>
        <Button
          isDisabled={!canSubmit || isPending}
          isLoading={isPending}
          variant="primary"
          onClick={() => onSave(form)}
        >
          {mode === 'add' ? 'Add Repository' : 'Save Changes'}
        </Button>
        <Button variant="link" onClick={onClose}>
          Cancel
        </Button>
      </ModalFooter>
    </Modal>
  );
};

const DeleteConfirmModal = ({
  isOpen,
  name,
  onClose,
  onConfirm,
}: {
  isOpen: boolean;
  name: string;
  onClose: () => void;
  onConfirm: () => void;
}) => (
  <Modal isOpen={isOpen} variant={ModalVariant.small} onClose={onClose}>
    <ModalHeader title="Remove repository?" />
    <ModalBody>
      <Content component="p">
        Are you sure you want to remove <strong>{name}</strong>? This will stop collecting data from
        this repository in future team reports.
      </Content>
    </ModalBody>
    <ModalFooter>
      <Button variant="danger" onClick={onConfirm}>
        Remove
      </Button>
      <Button variant="link" onClick={onClose}>
        Cancel
      </Button>
    </ModalFooter>
  </Modal>
);

export const ReportRepoSettings = () => {
  const queryClient = useQueryClient();
  const { availableComponents, enrichedComponents } = useComponentFilter();

  const { data: repos = [] } = useQuery({
    queryFn: () => fetchReportRepos(),
    queryKey: ['reportRepos'],
    staleTime: FIVE_MINUTES_MS,
  });

  const createMutation = useMutation({
    mutationFn: (data: CreateReportRepo) => createReportRepoApi(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['reportRepos'] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ data, id }: { data: Partial<CreateReportRepo>; id: string }) =>
      updateReportRepoApi(id, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['reportRepos'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteReportRepoApi(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['reportRepos'] });
    },
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [editId, setEditId] = useState<string | null>(null);
  const [initialForm, setInitialForm] = useState(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<ReportRepo | null>(null);

  const openAdd = () => {
    setInitialForm({ ...EMPTY_FORM, component: availableComponents[0] ?? '' });
    setModalMode('add');
    setEditId(null);
    setModalOpen(true);
  };

  const openEdit = (repo: ReportRepo) => {
    setInitialForm({
      component: repo.component,
      enabled: repo.enabled,
      name: repo.name,
      project: repo.project ?? '',
      url: repo.url,
    });
    setModalMode('edit');
    setEditId(repo.id);
    setModalOpen(true);
  };

  const handleSave = (form: FormState) => {
    const data: CreateReportRepo = {
      component: form.component,
      enabled: form.enabled,
      name: form.name,
      project: form.project || undefined,
      url: form.url,
    };

    if (modalMode === 'add') {
      createMutation.mutate(data, { onSuccess: () => setModalOpen(false) });
    } else if (editId) {
      updateMutation.mutate({ data, id: editId }, { onSuccess: () => setModalOpen(false) });
    }
  };

  const handleToggleEnabled = (repo: ReportRepo) => {
    updateMutation.mutate({ data: { enabled: !repo.enabled }, id: repo.id });
  };

  const mutationError = createMutation.isError
    ? createMutation.error.message
    : updateMutation.isError
      ? updateMutation.error.message
      : undefined;

  return (
    <>
      <Card>
        <CardHeader
          actions={{
            actions: (
              <Button icon={<PlusCircleIcon />} size="sm" variant="primary" onClick={openAdd}>
                Add Repository
              </Button>
            ),
          }}
        >
          <CardTitle>Team Report &mdash; Repositories</CardTitle>
        </CardHeader>
        <CardBody>
          {repos.length === 0 ? (
            <EmptyState headingLevel="h3" icon={RepositoryIcon} titleText="No repositories">
              <EmptyStateBody>
                Add GitHub or GitLab repositories to collect PRs, commits, and MRs for the team team
                report. Each component can have its own set of repos. Authentication uses the global
                tokens from the Integrations section above.
              </EmptyStateBody>
            </EmptyState>
          ) : (
            <Table aria-label="Report repositories" variant="compact">
              <Thead>
                <Tr>
                  <Th>Repository</Th>
                  <Th>Component</Th>
                  <Th>URL</Th>
                  <Th>Enabled</Th>
                  <Th screenReaderText="Actions" />
                </Tr>
              </Thead>
              <Tbody>
                {repos.map(repo => (
                  <Tr key={repo.id}>
                    <Td dataLabel="Repository">
                      <Flex alignItems={{ default: 'alignItemsCenter' }} gap={{ default: 'gapSm' }}>
                        <FlexItem>
                          {repo.provider === 'github' ? <GithubIcon /> : <GitlabIcon />}
                        </FlexItem>
                        <FlexItem>
                          <strong>{repo.name}</strong>
                        </FlexItem>
                        <FlexItem>
                          <Label isCompact color={repo.provider === 'github' ? 'blue' : 'orange'}>
                            {repo.provider === 'github' ? 'GitHub' : 'GitLab'}
                          </Label>
                        </FlexItem>
                      </Flex>
                    </Td>
                    <Td dataLabel="Component">
                      <Label isCompact variant="outline">
                        {repo.component}
                      </Label>
                    </Td>
                    <Td dataLabel="URL">
                      <a href={repo.url} rel="noreferrer" target="_blank">
                        {repo.url}
                      </a>
                    </Td>
                    <Td dataLabel="Enabled">
                      <Switch
                        aria-label={`Toggle ${repo.name}`}
                        isChecked={repo.enabled}
                        onChange={() => handleToggleEnabled(repo)}
                      />
                    </Td>
                    <Td isActionCell>
                      <Flex gap={{ default: 'gapSm' }}>
                        <FlexItem>
                          <Button size="sm" variant="secondary" onClick={() => openEdit(repo)}>
                            Edit
                          </Button>
                        </FlexItem>
                        <FlexItem>
                          <Button
                            isDanger
                            size="sm"
                            variant="secondary"
                            onClick={() => setDeleteTarget(repo)}
                          >
                            Remove
                          </Button>
                        </FlexItem>
                      </Flex>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          )}
        </CardBody>
      </Card>

      <RepoFormModal
        availableComponents={availableComponents}
        enrichedComponents={enrichedComponents}
        error={mutationError}
        initial={initialForm}
        isOpen={modalOpen}
        isPending={createMutation.isPending || updateMutation.isPending}
        mode={modalMode}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
      />

      <DeleteConfirmModal
        isOpen={Boolean(deleteTarget)}
        name={deleteTarget?.name ?? ''}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteMutation.mutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(null) });
          }
        }}
      />
    </>
  );
};
