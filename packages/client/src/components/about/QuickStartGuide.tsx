import { type ReactNode, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  Button,
  Card,
  CardBody,
  Content,
  ExpandableSection,
  Flex,
  FlexItem,
  Label,
  Progress,
  ProgressSize,
} from '@patternfly/react-core';
import { ArrowRightIcon, CheckCircleIcon } from '@patternfly/react-icons';

import { type GuideStep } from './quickStartData/types';

type QuickStartGuideProps = {
  title: string;
  icon: ReactNode;
  steps: GuideStep[];
  defaultExpanded?: boolean;
  /** Parallel to steps — true when that step appears done. */
  stepDone?: boolean[];
};

export const QuickStartGuide = ({
  defaultExpanded,
  icon,
  stepDone,
  steps,
  title,
}: QuickStartGuideProps) => {
  const [expanded, setExpanded] = useState(defaultExpanded ?? false);
  const navigate = useNavigate();

  const requiredIndexes = steps
    .map((step, index) => (step.optional ? -1 : index))
    .filter(index => index >= 0);
  const completedRequired = requiredIndexes.filter(index => stepDone?.[index]).length;
  const requiredTotal = requiredIndexes.length;
  const progressPercent =
    requiredTotal > 0 ? Math.round((completedRequired / requiredTotal) * 100) : 0;

  return (
    <Card className="app-about-quickstart">
      <CardBody>
        <ExpandableSection
          isExpanded={expanded}
          toggleContent={
            <Flex
              alignItems={{ default: 'alignItemsCenter' }}
              flexWrap={{ default: 'wrap' }}
              spaceItems={{ default: 'spaceItemsSm' }}
            >
              <FlexItem>{icon}</FlexItem>
              <FlexItem>
                <strong>{title}</strong>
              </FlexItem>
              <FlexItem>
                <Label isCompact color="blue">
                  {steps.length} steps
                </Label>
              </FlexItem>
              {requiredTotal > 0 && (
                <FlexItem>
                  <Label isCompact color={progressPercent === 100 ? 'green' : 'grey'}>
                    {completedRequired}/{requiredTotal} done
                  </Label>
                </FlexItem>
              )}
            </Flex>
          }
          onToggle={(_e, isExpanded) => setExpanded(isExpanded)}
        >
          {requiredTotal > 0 && (
            <Progress
              aria-label={`${title} progress`}
              className="app-mb-md"
              measureLocation="outside"
              size={ProgressSize.sm}
              title="Setup progress"
              value={progressPercent}
            />
          )}
          <div className="app-about-steps">
            {steps.map((step, index) => {
              const done = Boolean(stepDone?.[index]);
              return (
                <div className="app-about-step" key={step.title}>
                  <Flex
                    alignItems={{ default: 'alignItemsFlexStart' }}
                    spaceItems={{ default: 'spaceItemsMd' }}
                  >
                    <FlexItem>
                      {done ? (
                        <CheckCircleIcon className="app-about-step-done-icon" />
                      ) : (
                        <span className="app-about-step-number">{index + 1}</span>
                      )}
                    </FlexItem>
                    <FlexItem className="app-flex-1">
                      <Content className="app-mb-none" component="p">
                        <strong>{step.title}</strong>
                        {step.optional && (
                          <Label isCompact className="app-ml-xs" color="grey">
                            Optional
                          </Label>
                        )}
                      </Content>
                      <Content className="app-text-muted" component="small">
                        {step.description}
                      </Content>
                      {step.link && (
                        <div className="app-mt-xs">
                          <Button
                            icon={<ArrowRightIcon />}
                            iconPosition="end"
                            size="sm"
                            variant="link"
                            onClick={() => navigate(step.link?.path ?? '')}
                          >
                            {step.link.label}
                          </Button>
                        </div>
                      )}
                    </FlexItem>
                  </Flex>
                </div>
              );
            })}
          </div>
        </ExpandableSection>
      </CardBody>
    </Card>
  );
};
