import { useNavigate } from 'react-router-dom';

import {
  Button,
  Content,
  Flex,
  FlexItem,
  Grid,
  GridItem,
  Label,
  PageSection,
} from '@patternfly/react-core';
import {
  BookOpenIcon,
  CompassIcon,
  LightbulbIcon,
  OutlinedClockIcon,
} from '@patternfly/react-icons';

import { type PollStatusResponse } from '../../api/poll';

import { APP_VERSION } from './whatsNewData';

type AboutStats = {
  launches: number;
  testItems: number;
  days: number;
};

type HeroSectionProps = {
  stats: AboutStats | undefined;
  pollStatus: PollStatusResponse | undefined;
  onOpenTab: (tab: string) => void;
};

export const HeroSection = ({ onOpenTab, pollStatus, stats }: HeroSectionProps) => {
  const navigate = useNavigate();

  return (
    <PageSection className="app-about-hero">
      <Grid hasGutter>
        <GridItem md={8} span={12}>
          <Flex
            alignItems={{ default: 'alignItemsCenter' }}
            className="app-mb-sm"
            spaceItems={{ default: 'spaceItemsSm' }}
          >
            <FlexItem>
              <Content className="app-mb-none" component="h1">
                CNV Console Monitor
              </Content>
            </FlexItem>
            <FlexItem>
              <Label isCompact color="blue">
                v{APP_VERSION}
              </Label>
            </FlexItem>
          </Flex>
          <Content className="app-about-subtitle" component="p">
            Daily monitoring for CNV Console test runs from ReportPortal. Track health, triage
            failures, manage releases, and get AI-powered insights — all in one place.
          </Content>
          <Flex
            className="app-mt-md"
            flexWrap={{ default: 'wrap' }}
            spaceItems={{ default: 'spaceItemsSm' }}
          >
            <FlexItem>
              <Button
                icon={<CompassIcon />}
                size="sm"
                variant="primary"
                onClick={() => onOpenTab('features')}
              >
                Browse features
              </Button>
            </FlexItem>
            <FlexItem>
              <Button
                icon={<BookOpenIcon />}
                size="sm"
                variant="secondary"
                onClick={() => onOpenTab('quickstart')}
              >
                Quick start
              </Button>
            </FlexItem>
            <FlexItem>
              <Button
                icon={<LightbulbIcon />}
                size="sm"
                variant="link"
                onClick={() => onOpenTab('tips')}
              >
                Tips & shortcuts
              </Button>
            </FlexItem>
            <FlexItem>
              <Button size="sm" variant="link" onClick={() => navigate('/settings?tab=about')}>
                Settings → About
              </Button>
            </FlexItem>
          </Flex>
        </GridItem>
        <GridItem md={4} span={12}>
          <Flex
            flexWrap={{ default: 'wrap' }}
            justifyContent={{ default: 'justifyContentFlexEnd' }}
            spaceItems={{ default: 'spaceItemsMd' }}
          >
            {stats && (
              <>
                <FlexItem>
                  <div className="app-about-stat">
                    <span className="app-about-stat-value">{stats.launches.toLocaleString()}</span>
                    <span className="app-about-stat-label">Launches</span>
                  </div>
                </FlexItem>
                <FlexItem>
                  <div className="app-about-stat">
                    <span className="app-about-stat-value">{stats.testItems.toLocaleString()}</span>
                    <span className="app-about-stat-label">Test Items</span>
                  </div>
                </FlexItem>
                <FlexItem>
                  <div className="app-about-stat">
                    <span className="app-about-stat-value">{stats.days}</span>
                    <span className="app-about-stat-label">Days of Data</span>
                  </div>
                </FlexItem>
              </>
            )}
            {pollStatus?.lastPollAt && (
              <FlexItem>
                <Label isCompact color="blue" icon={<OutlinedClockIcon />}>
                  Last sync: {new Date(pollStatus.lastPollAt).toLocaleString()}
                </Label>
              </FlexItem>
            )}
          </Flex>
        </GridItem>
      </Grid>
    </PageSection>
  );
};
