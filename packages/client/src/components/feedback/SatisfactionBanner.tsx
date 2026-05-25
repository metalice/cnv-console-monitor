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
      title={
        <Flex alignItems={{ default: 'alignItemsCenter' }} spaceItems={{ default: 'spaceItemsMd' }}>
          <FlexItem>
            Your feedback &ldquo;{item.description}
            {item.description.length >= 100 ? '…' : ''}&rdquo; was resolved. Was this helpful?
          </FlexItem>
          <FlexItem>
            <Button
              icon={<OutlinedThumbsUpIcon />}
              isDisabled={submitMutation.isPending}
              size="sm"
              variant="link"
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
              variant="link"
              onClick={() => handleRate(false)}
            >
              No
            </Button>
          </FlexItem>
        </Flex>
      }
      variant="info"
    />
  );
};
