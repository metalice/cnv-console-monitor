import {
  Button,
  Flex,
  FlexItem,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Progress,
  ProgressSize,
  Spinner,
} from '@patternfly/react-core';
import {
  CheckCircleIcon,
  ExclamationCircleIcon,
  MinusCircleIcon,
  SyncAltIcon,
} from '@patternfly/react-icons';

import type { ConnectionTestItem } from './connectionTestRegistry';
import { getTestAllSummary, type TestAllConnectionsState } from './useTestAllConnections';

type ConnectionTestModalProps = {
  testAll: TestAllConnectionsState;
};

const StatusIcon = ({ status }: { status: ConnectionTestItem['status'] }) => {
  if (status === 'running') {
    return <SyncAltIcon className="app-connection-test-icon app-connection-test-icon--running" />;
  }
  if (status === 'success') {
    return (
      <CheckCircleIcon className="app-connection-test-icon app-connection-test-icon--success" />
    );
  }
  if (status === 'failed') {
    return (
      <ExclamationCircleIcon className="app-connection-test-icon app-connection-test-icon--failed" />
    );
  }
  if (status === 'skipped') {
    return (
      <MinusCircleIcon className="app-connection-test-icon app-connection-test-icon--skipped" />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="app-connection-test-icon app-connection-test-icon--pending"
    />
  );
};

const getIntroText = (testAll: TestAllConnectionsState): string => {
  const { completed, items, phase, remaining, runnable, total } = testAll;

  if (phase === 'loading') {
    return 'Discovering configured connections…';
  }
  if (phase === 'running') {
    return `Testing ${completed} of ${runnable} — ${remaining} remaining`;
  }
  if (phase === 'done') {
    return `Finished ${total} checks: ${getTestAllSummary(items)}`;
  }
  if (runnable === 0) {
    return 'No configured connections to test.';
  }
  return `Ready to test ${runnable} connection${runnable === 1 ? '' : 's'} (${total - runnable} skipped).`;
};

export const ConnectionTestModal = ({ testAll }: ConnectionTestModalProps) => {
  const { closeModal, completed, isOpen, items, phase, remaining, runnable, total } = testAll;
  const isLoading = phase === 'loading';
  const isRunning = phase === 'running';
  const isBusy = isLoading || isRunning;
  const progressValue = runnable > 0 ? Math.round((completed / runnable) * 100) : 100;
  const showProgress = !isLoading && total > 0;

  return (
    <Modal isOpen={isOpen} variant="medium" onClose={closeModal}>
      <ModalHeader title="Test all connections" />
      <ModalBody>
        <p className="app-connection-test-intro">{getIntroText(testAll)}</p>

        {isLoading && (
          <Flex
            alignItems={{ default: 'alignItemsCenter' }}
            className="app-mb-md"
            spaceItems={{ default: 'spaceItemsSm' }}
          >
            <FlexItem>
              <Spinner size="md" />
            </FlexItem>
            <FlexItem>Loading connection list…</FlexItem>
          </Flex>
        )}

        {showProgress && (
          <Progress
            className="app-mb-md"
            size={ProgressSize.sm}
            title={
              isRunning
                ? `${completed} tested · ${remaining} left`
                : `${runnable} tested · ${total - runnable} skipped`
            }
            value={isRunning || phase === 'done' ? progressValue : 0}
          />
        )}

        {items.length > 0 && (
          <ul className="app-connection-test-list">
            {items.map(item => (
              <li className="app-connection-test-row" key={item.id}>
                <Flex
                  alignItems={{ default: 'alignItemsFlexStart' }}
                  spaceItems={{ default: 'spaceItemsSm' }}
                >
                  <FlexItem>
                    <StatusIcon status={item.status} />
                  </FlexItem>
                  <FlexItem className="app-flex-1">
                    <div className="app-connection-test-label">{item.label}</div>
                    {item.message && (
                      <div className="app-connection-test-message">{item.message}</div>
                    )}
                  </FlexItem>
                </Flex>
              </li>
            ))}
          </ul>
        )}
      </ModalBody>
      <ModalFooter>
        <Button isDisabled={isBusy} variant="primary" onClick={closeModal}>
          {phase === 'done' ? 'Close' : 'Cancel'}
        </Button>
      </ModalFooter>
    </Modal>
  );
};
