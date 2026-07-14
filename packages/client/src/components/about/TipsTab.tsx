import {
  Card,
  CardBody,
  CardTitle,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Grid,
  GridItem,
  Label,
  List,
  ListItem,
} from '@patternfly/react-core';

export const TipsTab = () => (
  <div className="app-mt-lg">
    <Grid hasGutter>
      <GridItem md={6} span={12}>
        <Card>
          <CardTitle>Keyboard Shortcuts</CardTitle>
          <CardBody>
            <DescriptionList isHorizontal>
              <DescriptionListGroup>
                <DescriptionListTerm>
                  <Label isCompact>Cmd/Ctrl + S</Label>
                </DescriptionListTerm>
                <DescriptionListDescription>
                  Save settings (Settings page) or save Test Explorer file edits
                </DescriptionListDescription>
              </DescriptionListGroup>
              <DescriptionListGroup>
                <DescriptionListTerm>
                  <Label isCompact>Esc</Label>
                </DescriptionListTerm>
                <DescriptionListDescription>
                  Close drawers, modals, and context menus
                </DescriptionListDescription>
              </DescriptionListGroup>
            </DescriptionList>
          </CardBody>
        </Card>
      </GridItem>
      <GridItem md={6} span={12}>
        <Card>
          <CardTitle>URL Parameters</CardTitle>
          <CardBody>
            <DescriptionList isCompact isHorizontal>
              <DescriptionListGroup>
                <DescriptionListTerm>
                  <Label isCompact>?components=a,b</Label>
                </DescriptionListTerm>
                <DescriptionListDescription>Filter by components</DescriptionListDescription>
              </DescriptionListGroup>
              <DescriptionListGroup>
                <DescriptionListTerm>
                  <Label isCompact>?projects=CNV,MTV</Label>
                </DescriptionListTerm>
                <DescriptionListDescription>Filter by Jira projects</DescriptionListDescription>
              </DescriptionListGroup>
              <DescriptionListGroup>
                <DescriptionListTerm>
                  <Label isCompact>?version=4.18</Label>
                </DescriptionListTerm>
                <DescriptionListDescription>
                  Filter dashboard by CNV version
                </DescriptionListDescription>
              </DescriptionListGroup>
              <DescriptionListGroup>
                <DescriptionListTerm>
                  <Label isCompact>?tiers=TIER-1,TIER-2</Label>
                </DescriptionListTerm>
                <DescriptionListDescription>Filter by test tiers</DescriptionListDescription>
              </DescriptionListGroup>
              <DescriptionListGroup>
                <DescriptionListTerm>
                  <Label isCompact>?tab=polling</Label>
                </DescriptionListTerm>
                <DescriptionListDescription>
                  Open Settings → Polling (also supports integrations&sub=…)
                </DescriptionListDescription>
              </DescriptionListGroup>
              <DescriptionListGroup>
                <DescriptionListTerm>
                  <Label isCompact>?tab=features</Label>
                </DescriptionListTerm>
                <DescriptionListDescription>
                  Deep-link About tabs: overview, features, quickstart, tips
                </DescriptionListDescription>
              </DescriptionListGroup>
            </DescriptionList>
          </CardBody>
        </Card>
      </GridItem>
      <GridItem md={6} span={12}>
        <Card>
          <CardTitle>Pro Tips</CardTitle>
          <CardBody>
            <List>
              <ListItem>
                The <strong>global project / component filter</strong> in the masthead persists
                across pages — pick a project first to scope components.
              </ListItem>
              <ListItem>
                Use the <strong>date range selector</strong> in the masthead to control the lookback
                window. Custom date ranges are supported.
              </ListItem>
              <ListItem>
                Copy any page URL to share a <strong>filtered view</strong> with your team — filters
                are encoded in the URL.
              </ListItem>
              <ListItem>
                <strong>Bulk triage</strong> on the Failures page: select multiple items with
                checkboxes, then classify them all at once.
              </ListItem>
              <ListItem>
                Click a <strong>test name</strong> anywhere to open its Test Profile with full
                history and streak data.
              </ListItem>
              <ListItem>
                The <strong>Activity</strong> nav item shows a badge when there is new activity
                since your last visit.
              </ListItem>
              <ListItem>
                Browse <strong>About → Features</strong> with search and QE/Admin filters, or export
                the catalog as Markdown for onboarding docs.
              </ListItem>
            </List>
          </CardBody>
        </Card>
      </GridItem>
      <GridItem md={6} span={12}>
        <Card>
          <CardTitle>Data &amp; Sync</CardTitle>
          <CardBody>
            <List>
              <ListItem>
                Data is synced from ReportPortal on a schedule (default: every 15 minutes). You can
                trigger a manual sync from the masthead.
              </ListItem>
              <ListItem>
                A <strong>Fill historical data</strong> action in Settings → Polling imports the
                configured History Range (up to 180 days by default) without wiping the database.
                Use this after first setup or when coverage looks short.
              </ListItem>
              <ListItem>
                Use <strong>Test all connections</strong> on the Settings status banner to verify
                ReportPortal, Jira, Jenkins, Git, Smartsheet, AI, Job Insight, and repositories in
                one run.
              </ListItem>
              <ListItem>
                Jenkins enrichment adds component, team, and tier metadata from build parameters. It
                runs automatically after each sync.
              </ListItem>
              <ListItem>
                The <strong>pipeline activity log</strong> in Settings shows detailed progress and
                error messages for each sync run.
              </ListItem>
            </List>
          </CardBody>
        </Card>
      </GridItem>
    </Grid>
  </div>
);
