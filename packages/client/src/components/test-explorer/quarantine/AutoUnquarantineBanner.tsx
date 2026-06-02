import type { AutoUnquarantineCandidate } from '@cnv-monitor/shared';

import { Alert, Button, ExpandableSection, Label } from '@patternfly/react-core';
import { Table, Tbody, Td, Th, Thead, Tr } from '@patternfly/react-table';
import { useQuery } from '@tanstack/react-query';

import { fetchAutoUnquarantineCandidates } from '../../../api/quarantine';

const ONE_MINUTE_MS = 60_000;

type AutoUnquarantineBannerProps = {
  onResolve?: (id: string) => void;
};

export const AutoUnquarantineBanner = ({ onResolve }: AutoUnquarantineBannerProps) => {
  const { data: candidates } = useQuery<AutoUnquarantineCandidate[]>({
    queryFn: fetchAutoUnquarantineCandidates,
    queryKey: ['autoUnquarantineCandidates'],
    staleTime: ONE_MINUTE_MS,
  });

  if (!candidates || candidates.length === 0) return null;

  return (
    <Alert
      isInline
      title={`${candidates.length} quarantined test${candidates.length > 1 ? 's' : ''} may be ready to unquarantine`}
      variant="success"
    >
      <ExpandableSection toggleText="View candidates">
        <Table aria-label="Auto-unquarantine candidates" variant="compact">
          <Thead>
            <Tr>
              <Th>Test Name</Th>
              <Th>Component</Th>
              <Th>Consecutive Passes</Th>
              <Th>Days Quarantined</Th>
              <Th />
            </Tr>
          </Thead>
          <Tbody>
            {candidates.map(candidate => (
              <Tr key={candidate.id}>
                <Td className="app-text-mono app-text-sm" dataLabel="Test Name">
                  {candidate.testName.split('.').pop() ?? candidate.testName}
                </Td>
                <Td dataLabel="Component">{candidate.component ?? '-'}</Td>
                <Td dataLabel="Consecutive Passes">
                  <Label isCompact color="green">
                    {candidate.consecutivePasses} passes
                  </Label>
                </Td>
                <Td dataLabel="Days Quarantined">{candidate.daysSinceQuarantined}d</Td>
                <Td dataLabel="Action">
                  {onResolve && (
                    <Button
                      isInline
                      size="sm"
                      variant="link"
                      onClick={() => onResolve(candidate.id)}
                    >
                      Unquarantine
                    </Button>
                  )}
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      </ExpandableSection>
    </Alert>
  );
};
