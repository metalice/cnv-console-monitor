import { Alert, Button, Flex, FlexItem } from '@patternfly/react-core';
import { OutlinedThumbsDownIcon, OutlinedThumbsUpIcon } from '@patternfly/react-icons';

import { usePendingSatisfaction, useSubmitSatisfaction } from '../../hooks/useFeedback';

export const SatisfactionBanner = () => {
  const { data: items } = usePendingSatisfaction();
  const submitMutation = useSubmitSatisfaction();

  if (!items || items.length === 0) {
    return null;
  }

  const item = items[0];

  const handleRate = (satisfaction: boolean) => {
    submitMutation.mutate({ id: item.id, satisfaction });
  };

  return (
    <Alert
      isInline
      className="app-mb-md"
      title="Was this feedback resolution helpful?"
      variant="info"
    >
      <Flex
        alignItems={{ default: 'alignItemsCenter' }}
        flexWrap={{ default: 'wrap' }}
        spaceItems={{ default: 'spaceItemsMd' }}
      >
        <FlexItem className="app-flex-1">
          Your feedback &ldquo;{item.description}
          {item.description.length >= 100 ? '…' : ''}&rdquo; was resolved.
        </FlexItem>
        <FlexItem>
          <Button
            icon={<OutlinedThumbsUpIcon />}
            isDisabled={submitMutation.isPending}
            size="sm"
            variant="secondary"
            onClick={() => handleRate(true)}
          >
            Yes
          </Button>
        </FlexItem>
        <FlexItem>
          <Button
            icon={<OutlinedThumbsDownIcon />}
            isDisabled={submitMutation.isPending}
            size="sm"
            variant="secondary"
            onClick={() => handleRate(false)}
          >
            No
          </Button>
        </FlexItem>
      </Flex>
    </Alert>
  );
};
