import type { SkipInsights as SkipInsightsType } from '@cnv-monitor/shared';

import {
  Alert,
  Card,
  CardBody,
  CardTitle,
  Content,
  Flex,
  FlexItem,
  Grid,
  GridItem,
  Label,
  Progress,
  ProgressMeasureLocation,
  Spinner,
} from '@patternfly/react-core';
import { ArrowRightIcon } from '@patternfly/react-icons';
import { useQuery } from '@tanstack/react-query';

import { fetchSkipInsights } from '../../../api/skipAnalysis';

const TWO_MINUTES_MS = 120_000;

type SkipInsightsProps = {
  component?: string;
  project?: string;
};

export const SkipInsights = ({ component, project }: SkipInsightsProps) => {
  const { data, isError, isLoading } = useQuery<SkipInsightsType>({
    queryFn: () => fetchSkipInsights(component, project),
    queryKey: ['skipInsights', component, project],
    staleTime: TWO_MINUTES_MS,
  });

  if (isLoading) {
    return (
      <Card>
        <CardTitle>Environment Skip Insights</CardTitle>
        <CardBody>
          <div className="app-flex-center app-p-lg">
            <Spinner aria-label="Loading insights" size="md" />
          </div>
        </CardBody>
      </Card>
    );
  }

  if (isError) {
    return (
      <Card>
        <CardTitle>Environment Skip Insights</CardTitle>
        <CardBody>
          <Alert isInline title="Failed to load insights" variant="danger" />
        </CardBody>
      </Card>
    );
  }

  if (!data) return null;

  const maxSkipCount = Math.max(...data.perVersion.map(ver => ver.skipCount), 1);
  const maxTierCount = Math.max(...data.perTier.map(tier => tier.skipCount), 1);

  return (
    <Card>
      <CardTitle>Environment Skip Insights</CardTitle>
      <CardBody>
        <Grid hasGutter>
          <GridItem md={6} span={12}>
            <Content className="app-mb-sm" component="h4">
              Skips by OCP Version
            </Content>
            <Content className="app-text-muted app-mb-md" component="small">
              How many tests are skipped per OCP major version
            </Content>
            {data.perVersion.length > 0 ? (
              <Flex direction={{ default: 'column' }} spaceItems={{ default: 'spaceItemsXs' }}>
                {data.perVersion.map(ver => (
                  <FlexItem key={ver.version}>
                    <Flex
                      alignItems={{ default: 'alignItemsCenter' }}
                      spaceItems={{ default: 'spaceItemsSm' }}
                    >
                      <FlexItem style={{ minWidth: '50px' }}>
                        <Content className="app-text-mono" component="small">
                          {ver.version}
                        </Content>
                      </FlexItem>
                      <FlexItem grow={{ default: 'grow' }}>
                        <Progress
                          aria-label={`${ver.version}: ${ver.skipCount} skipped`}
                          label={`${ver.skipCount} skipped / ${ver.totalTests} total`}
                          measureLocation={ProgressMeasureLocation.outside}
                          value={Math.round((ver.skipCount / maxSkipCount) * 100)}
                          variant={ver.skipCount > ver.totalTests * 0.3 ? 'danger' : undefined}
                        />
                      </FlexItem>
                    </Flex>
                  </FlexItem>
                ))}
              </Flex>
            ) : (
              <Content className="app-text-muted" component="small">
                No version-specific skip data available.
              </Content>
            )}
          </GridItem>

          <GridItem md={6} span={12}>
            <Content className="app-mb-sm" component="h4">
              Skips by Tier
            </Content>
            <Content className="app-text-muted app-mb-md" component="small">
              How many tests are skipped per test tier
            </Content>
            {data.perTier.length > 0 ? (
              <Flex direction={{ default: 'column' }} spaceItems={{ default: 'spaceItemsXs' }}>
                {data.perTier.map(tier => (
                  <FlexItem key={tier.tier}>
                    <Flex
                      alignItems={{ default: 'alignItemsCenter' }}
                      spaceItems={{ default: 'spaceItemsSm' }}
                    >
                      <FlexItem style={{ minWidth: '70px' }}>
                        <Label isCompact>{tier.tier}</Label>
                      </FlexItem>
                      <FlexItem grow={{ default: 'grow' }}>
                        <Progress
                          aria-label={`${tier.tier}: ${tier.skipCount} skipped`}
                          label={`${tier.skipCount} tests`}
                          measureLocation={ProgressMeasureLocation.outside}
                          value={Math.round((tier.skipCount / maxTierCount) * 100)}
                        />
                      </FlexItem>
                    </Flex>
                  </FlexItem>
                ))}
              </Flex>
            ) : (
              <Content className="app-text-muted" component="small">
                No tier-specific skip data available.
              </Content>
            )}
          </GridItem>

          {data.versionGated.length > 0 && (
            <GridItem span={12}>
              <Content className="app-mb-sm" component="h4">
                Version-Gated Tests
              </Content>
              <Content className="app-text-muted app-mb-md" component="small">
                Tests that skip on an older OCP version but run on a newer one
              </Content>
              <Flex direction={{ default: 'column' }} spaceItems={{ default: 'spaceItemsSm' }}>
                {data.versionGated.map(gated => (
                  <FlexItem key={`${gated.skipVersion}-${gated.runVersion}`}>
                    <Flex
                      alignItems={{ default: 'alignItemsCenter' }}
                      spaceItems={{ default: 'spaceItemsSm' }}
                    >
                      <FlexItem>
                        <Label isCompact color="red">
                          {gated.skipVersion}
                        </Label>
                      </FlexItem>
                      <FlexItem>
                        <ArrowRightIcon />
                      </FlexItem>
                      <FlexItem>
                        <Label isCompact color="green">
                          {gated.runVersion}
                        </Label>
                      </FlexItem>
                      <FlexItem>
                        <Content component="small">
                          {gated.testCount} test{gated.testCount > 1 ? 's' : ''} started running
                        </Content>
                      </FlexItem>
                    </Flex>
                  </FlexItem>
                ))}
              </Flex>
            </GridItem>
          )}
        </Grid>
      </CardBody>
    </Card>
  );
};
