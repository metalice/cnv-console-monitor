import { useMemo, useState } from 'react';

import {
  Button,
  Content,
  Flex,
  FlexItem,
  Grid,
  GridItem,
  TextInput,
  ToggleGroup,
  ToggleGroupItem,
} from '@patternfly/react-core';
import { DownloadIcon, SearchIcon } from '@patternfly/react-icons';

import { useToast } from '../../context/ToastContext';

import { FeatureGroup } from './FeatureCard';
import { FEATURE_GROUPS } from './featureData';

type AudienceFilter = 'all' | 'qe' | 'admin';

const exportFeaturesMarkdown = (): string => {
  const lines = ['# CNV Console Monitor — Features', ''];
  for (const group of FEATURE_GROUPS) {
    lines.push(`## ${group.title}`, '');
    for (const feature of group.features) {
      const badges = [feature.adminOnly ? 'Admin' : null, feature.aiPowered ? 'AI' : null].filter(
        Boolean,
      );
      const badgeText = badges.length > 0 ? ` (${badges.join(', ')})` : '';
      lines.push(`### ${feature.title}${badgeText}`, '');
      lines.push(feature.description, '');
      if (feature.path) {
        lines.push(`Path: \`${feature.path}\``, '');
      }
      for (const capability of feature.capabilities) {
        lines.push(`- ${capability}`);
      }
      lines.push('');
    }
  }
  return lines.join('\n');
};

const jumpToGroup = (title: string) => {
  const id = `about-feature-${title.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')}`;
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

export const FeaturesTab = () => {
  const { addToast } = useToast();
  const [search, setSearch] = useState('');
  const [audience, setAudience] = useState<AudienceFilter>('all');

  const filteredGroups = useMemo(() => {
    const query = search.trim().toLowerCase();
    return FEATURE_GROUPS.map(group => ({
      ...group,
      features: group.features.filter(feature => {
        if (audience === 'admin' && !feature.adminOnly) {
          return false;
        }
        if (audience === 'qe' && feature.adminOnly) {
          return false;
        }
        if (!query) {
          return true;
        }
        const haystack = [feature.title, feature.description, ...feature.capabilities]
          .join(' ')
          .toLowerCase();
        return haystack.includes(query);
      }),
    })).filter(group => group.features.length > 0);
  }, [audience, search]);

  const totalVisible = filteredGroups.reduce((sum, group) => sum + group.features.length, 0);

  const handleExport = () => {
    const markdown = exportFeaturesMarkdown();
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cnv-monitor-features-${new Date().toISOString().split('T')[0]}.md`;
    link.click();
    URL.revokeObjectURL(url);
    addToast('success', 'Feature list exported as Markdown');
  };

  return (
    <div className="app-mt-lg">
      <Flex
        alignItems={{ default: 'alignItemsFlexEnd' }}
        className="app-mb-md"
        flexWrap={{ default: 'wrap' }}
        justifyContent={{ default: 'justifyContentSpaceBetween' }}
        spaceItems={{ default: 'spaceItemsMd' }}
      >
        <FlexItem className="app-about-features-search">
          <TextInput
            aria-label="Search features"
            customIcon={<SearchIcon />}
            placeholder="Search features and capabilities…"
            type="search"
            value={search}
            onChange={(_e, value) => setSearch(value)}
          />
        </FlexItem>
        <FlexItem>
          <ToggleGroup aria-label="Feature audience filter">
            <ToggleGroupItem
              isSelected={audience === 'all'}
              text="All"
              onChange={() => setAudience('all')}
            />
            <ToggleGroupItem
              isSelected={audience === 'qe'}
              text="QE"
              onChange={() => setAudience('qe')}
            />
            <ToggleGroupItem
              isSelected={audience === 'admin'}
              text="Admin"
              onChange={() => setAudience('admin')}
            />
          </ToggleGroup>
        </FlexItem>
        <FlexItem>
          <Button icon={<DownloadIcon />} size="sm" variant="secondary" onClick={handleExport}>
            Export Markdown
          </Button>
        </FlexItem>
      </Flex>

      <Content className="app-text-muted app-mb-sm" component="small">
        Showing {totalVisible} feature{totalVisible === 1 ? '' : 's'} in {filteredGroups.length}{' '}
        group{filteredGroups.length === 1 ? '' : 's'}. Click a chip to jump to a section.
      </Content>

      <Flex
        className="app-mb-md app-about-jump-chips"
        flexWrap={{ default: 'wrap' }}
        spaceItems={{ default: 'spaceItemsSm' }}
      >
        {filteredGroups.map(group => (
          <FlexItem key={group.title}>
            <Button variant="control" onClick={() => jumpToGroup(group.title)}>
              {group.title} ({group.features.length})
            </Button>
          </FlexItem>
        ))}
      </Flex>

      {filteredGroups.length === 0 ? (
        <Content className="app-text-muted" component="p">
          No features match your search or filter.
        </Content>
      ) : (
        <Grid hasGutter>
          {filteredGroups.map(group => (
            <GridItem key={group.title} md={6} span={12}>
              <FeatureGroup
                {...group}
                forceExpanded={search.trim().length > 0}
                searchQuery={search}
              />
            </GridItem>
          ))}
        </Grid>
      )}
    </div>
  );
};
