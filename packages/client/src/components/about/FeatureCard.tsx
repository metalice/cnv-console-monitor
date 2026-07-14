import { type ReactNode, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  Button,
  Card,
  CardBody,
  CardTitle,
  Content,
  ExpandableSection,
  Flex,
  FlexItem,
  Label,
  List,
  ListItem,
} from '@patternfly/react-core';
import { AngleDownIcon, AngleRightIcon, ArrowRightIcon } from '@patternfly/react-icons';

export type FeatureItem = {
  title: string;
  description: string;
  path?: string;
  capabilities: string[];
  adminOnly?: boolean;
  aiPowered?: boolean;
  icon?: ReactNode;
};

export type FeatureGroupProps = {
  title: string;
  icon: ReactNode;
  features: FeatureItem[];
  defaultExpanded?: boolean;
  forceExpanded?: boolean;
};

const matchesQuery = (feature: FeatureItem, query: string): boolean => {
  if (!query) {
    return true;
  }
  const haystack = [feature.title, feature.description, ...feature.capabilities]
    .join(' ')
    .toLowerCase();
  return haystack.includes(query);
};

type FeatureGroupComponentProps = FeatureGroupProps & { searchQuery?: string };

export const FeatureGroup = ({
  defaultExpanded = false,
  features,
  forceExpanded,
  icon,
  searchQuery = '',
  title,
}: FeatureGroupComponentProps) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const navigate = useNavigate();
  const query = searchQuery.trim().toLowerCase();
  const visibleFeatures = features.filter(feature => matchesQuery(feature, query));
  const isExpanded = forceExpanded || expanded || (query.length > 0 && visibleFeatures.length > 0);

  if (visibleFeatures.length === 0) {
    return null;
  }

  const groupId = `about-feature-${title.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')}`;

  return (
    <Card className="app-about-feature-group" id={groupId}>
      <CardTitle>
        <Flex alignItems={{ default: 'alignItemsCenter' }} spaceItems={{ default: 'spaceItemsSm' }}>
          <FlexItem>{icon}</FlexItem>
          <FlexItem>
            <span>{title}</span>
          </FlexItem>
          <FlexItem>
            <Label isCompact color="blue">
              {visibleFeatures.length}
              {visibleFeatures.length !== features.length ? ` / ${features.length}` : ''}
            </Label>
          </FlexItem>
        </Flex>
      </CardTitle>
      <CardBody>
        <ExpandableSection
          isExpanded={isExpanded}
          toggleContent={
            <Flex
              alignItems={{ default: 'alignItemsCenter' }}
              spaceItems={{ default: 'spaceItemsSm' }}
            >
              <FlexItem>{isExpanded ? <AngleDownIcon /> : <AngleRightIcon />}</FlexItem>
              <FlexItem>
                {isExpanded ? 'Show less' : `Show ${visibleFeatures.length} features`}
              </FlexItem>
            </Flex>
          }
          onToggle={(_e, nextExpanded) => {
            if (!forceExpanded && query.length === 0) {
              setExpanded(nextExpanded);
            }
          }}
        >
          {visibleFeatures.map(feature => (
            <div className="app-about-feature-item" key={feature.title}>
              <Flex
                alignItems={{ default: 'alignItemsFlexStart' }}
                justifyContent={{ default: 'justifyContentSpaceBetween' }}
              >
                <FlexItem className="app-flex-1">
                  <Flex
                    alignItems={{ default: 'alignItemsCenter' }}
                    className="app-mb-xs"
                    spaceItems={{ default: 'spaceItemsSm' }}
                  >
                    {feature.icon && <FlexItem>{feature.icon}</FlexItem>}
                    <FlexItem>
                      <strong>{feature.title}</strong>
                    </FlexItem>
                    {feature.adminOnly && (
                      <FlexItem>
                        <Label isCompact color="orange">
                          Admin
                        </Label>
                      </FlexItem>
                    )}
                    {feature.aiPowered && (
                      <FlexItem>
                        <Label isCompact color="purple">
                          AI
                        </Label>
                      </FlexItem>
                    )}
                  </Flex>
                  <Content className="app-text-muted app-mb-sm" component="small">
                    {feature.description}
                  </Content>
                  <List isPlain className="app-about-capability-list">
                    {feature.capabilities.map(capability => (
                      <ListItem key={capability}>
                        <Content component="small">{capability}</Content>
                      </ListItem>
                    ))}
                  </List>
                </FlexItem>
                {feature.path && (
                  <FlexItem>
                    <Button
                      icon={<ArrowRightIcon />}
                      iconPosition="end"
                      size="sm"
                      variant="link"
                      onClick={() => navigate(feature.path ?? '')}
                    >
                      Open
                    </Button>
                  </FlexItem>
                )}
              </Flex>
            </div>
          ))}
        </ExpandableSection>
      </CardBody>
    </Card>
  );
};
