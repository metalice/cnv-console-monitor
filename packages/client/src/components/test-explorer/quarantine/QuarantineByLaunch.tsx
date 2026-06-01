import { useNavigate } from 'react-router-dom';

import {
  Alert,
  Button,
  Card,
  CardBody,
  CardTitle,
  Content,
  EmptyState,
  EmptyStateBody,
  Label,
  Spinner,
  Tooltip,
} from '@patternfly/react-core';
import { BanIcon } from '@patternfly/react-icons';
import { Table, Tbody, Td, Th, Thead, Tr } from '@patternfly/react-table';
import { useQuery } from '@tanstack/react-query';

import { fetchQuarantinesByLaunch } from '../../../api/quarantine';

const ONE_MINUTE_MS = 60_000;
const LAUNCH_NAME_MAX_LENGTH = 40;

type QuarantineByLaunchProps = {
  componentFilter?: string | null;
};

export const QuarantineByLaunch = ({ componentFilter }: QuarantineByLaunchProps) => {
  const navigate = useNavigate();

  const {
    data: rawData,
    isError,
    isLoading,
  } = useQuery({
    queryFn: () => fetchQuarantinesByLaunch(20),
    queryKey: ['quarantinesByLaunch'],
    staleTime: ONE_MINUTE_MS,
  });

  const data = componentFilter
    ? rawData?.filter(row => row.component === componentFilter)
    : rawData;

  return (
    <Card>
      <CardTitle>Impacted Launches</CardTitle>
      <CardBody>
        <Content className="app-text-muted app-mb-sm" component="small">
          Recent launches with quarantined test failures
        </Content>
        {isError && <Alert isInline title="Failed to load launch data" variant="danger" />}
        {isLoading ? (
          <div className="app-flex-center app-p-lg">
            <Spinner aria-label="Loading launch data" size="md" />
          </div>
        ) : data && data.length > 0 ? (
          <div className="app-table-scroll">
            <Table aria-label="Quarantine by launch" variant="compact">
              <Thead>
                <Tr>
                  <Th>Launch</Th>
                  <Th>Version</Th>
                  <Th>Component</Th>
                  <Th>Quarantined</Th>
                  <Th />
                </Tr>
              </Thead>
              <Tbody>
                {data.map(row => {
                  const truncated = row.launchName.length > LAUNCH_NAME_MAX_LENGTH;
                  const displayName = truncated
                    ? `${row.launchName.slice(0, LAUNCH_NAME_MAX_LENGTH)}...`
                    : row.launchName;

                  return (
                    <Tr key={row.rpId}>
                      <Td className="app-text-sm" dataLabel="Launch">
                        {truncated ? (
                          <Tooltip content={row.launchName}>
                            <span>{displayName}</span>
                          </Tooltip>
                        ) : (
                          displayName
                        )}
                      </Td>
                      <Td dataLabel="Version">{row.version ?? '-'}</Td>
                      <Td dataLabel="Component">{row.component ?? '-'}</Td>
                      <Td dataLabel="Quarantined">
                        <Label isCompact color="orange">
                          {row.quarantinedTestCount}
                        </Label>
                      </Td>
                      <Td dataLabel="Action">
                        <Button
                          isInline
                          size="sm"
                          variant="link"
                          onClick={() => navigate(`/launch/${row.rpId}`)}
                        >
                          View
                        </Button>
                      </Td>
                    </Tr>
                  );
                })}
              </Tbody>
            </Table>
          </div>
        ) : (
          <EmptyState icon={BanIcon} variant="sm">
            <Content component="h4">No impacted launches</Content>
            <EmptyStateBody>No recent launches impacted by quarantined tests.</EmptyStateBody>
          </EmptyState>
        )}
      </CardBody>
    </Card>
  );
};
