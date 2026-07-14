import { useNavigate } from 'react-router-dom';

import {
  Button,
  Card,
  CardBody,
  CardTitle,
  Content,
  Flex,
  FlexItem,
  Label,
  List,
  ListItem,
} from '@patternfly/react-core';
import { ArrowRightIcon, BoltIcon } from '@patternfly/react-icons';

import { WHATS_NEW_ITEMS } from './whatsNewData';

export const WhatsNewSection = () => {
  const navigate = useNavigate();

  return (
    <Card className="app-mb-lg app-about-whats-new">
      <CardTitle>
        <Flex alignItems={{ default: 'alignItemsCenter' }} spaceItems={{ default: 'spaceItemsSm' }}>
          <FlexItem>
            <BoltIcon />
          </FlexItem>
          <FlexItem>What&apos;s new</FlexItem>
          <FlexItem>
            <Label isCompact color="purple">
              Recent
            </Label>
          </FlexItem>
        </Flex>
      </CardTitle>
      <CardBody>
        <List isPlain className="app-about-whats-new-list">
          {WHATS_NEW_ITEMS.map(item => (
            <ListItem key={item.title}>
              <Flex
                alignItems={{ default: 'alignItemsFlexStart' }}
                justifyContent={{ default: 'justifyContentSpaceBetween' }}
                spaceItems={{ default: 'spaceItemsMd' }}
              >
                <FlexItem className="app-flex-1">
                  <strong>{item.title}</strong>
                  <Content className="app-text-muted" component="small">
                    {item.description}
                  </Content>
                </FlexItem>
                {item.path && (
                  <FlexItem>
                    <Button
                      icon={<ArrowRightIcon />}
                      iconPosition="end"
                      size="sm"
                      variant="link"
                      onClick={() => navigate(item.path ?? '')}
                    >
                      Open
                    </Button>
                  </FlexItem>
                )}
              </Flex>
            </ListItem>
          ))}
        </List>
      </CardBody>
    </Card>
  );
};
