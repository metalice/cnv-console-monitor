import { Button, Flex, FlexItem } from '@patternfly/react-core';

type UnsavedChangesBarProps = {
  isSaving: boolean;
  isVisible: boolean;
  onSave: () => void;
};

export const UnsavedChangesBar = ({ isSaving, isVisible, onSave }: UnsavedChangesBarProps) => (
  <div
    aria-hidden={!isVisible}
    className={`app-fixed-save-bar${isVisible ? ' app-fixed-save-bar--visible' : ''}`}
  >
    <Flex
      alignItems={{ default: 'alignItemsCenter' }}
      className="app-fixed-save-bar__inner"
      justifyContent={{ default: 'justifyContentSpaceBetween' }}
    >
      <FlexItem>
        <Flex alignItems={{ default: 'alignItemsCenter' }} spaceItems={{ default: 'spaceItemsSm' }}>
          <FlexItem>
            <span aria-hidden="true" className="app-unsaved-dot" />
          </FlexItem>
          <FlexItem>
            <span className="app-fixed-save-bar__message">You have unsaved changes</span>
          </FlexItem>
        </Flex>
      </FlexItem>
      <FlexItem>
        <Flex spaceItems={{ default: 'spaceItemsSm' }}>
          <FlexItem>
            <Button
              className="app-fixed-save-bar__discard"
              isDisabled={!isVisible}
              variant="link"
              onClick={() => window.location.reload()}
            >
              Discard
            </Button>
          </FlexItem>
          <FlexItem>
            <Button
              className="app-fixed-save-bar__save"
              isDisabled={!isVisible}
              isLoading={isSaving}
              variant="primary"
              onClick={onSave}
            >
              Save changes
            </Button>
          </FlexItem>
        </Flex>
      </FlexItem>
    </Flex>
  </div>
);
