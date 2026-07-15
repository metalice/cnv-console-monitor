import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { type PublicConfig } from '@cnv-monitor/shared';

import { PageSection, Tab, Tabs, TabTitleText } from '@patternfly/react-core';
import { useQuery } from '@tanstack/react-query';

import { type AIStatus, fetchAIStatus } from '../api/ai';
import { apiFetch } from '../api/client';
import { fetchPollStatus, type PollStatusResponse } from '../api/poll';
import { FeaturesTab } from '../components/about/FeaturesTab';
import { HeroSection } from '../components/about/HeroSection';
import { OverviewTab } from '../components/about/OverviewTab';
import { QuickStartTab } from '../components/about/QuickStartTab';
import { TipsTab } from '../components/about/TipsTab';
import { useAuth } from '../context/AuthContext';

const FIVE_MINUTES_MS = 5 * 60_000;
const VALID_ABOUT_TABS = new Set(['overview', 'features', 'quickstart', 'tips']);
const DEFAULT_ABOUT_TAB = 'overview';

export const AboutPage = () => {
  const { isAdmin } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabFromUrl = searchParams.get('tab') ?? DEFAULT_ABOUT_TAB;
  const resolvedTab = VALID_ABOUT_TABS.has(tabFromUrl) ? tabFromUrl : DEFAULT_ABOUT_TAB;
  const [activeTab, setActiveTab] = useState<string | number>(resolvedTab);

  useEffect(() => {
    document.title = 'About | CNV Console Monitor';
  }, []);

  useEffect(() => {
    setActiveTab(resolvedTab);
  }, [resolvedTab]);

  const openTab = useCallback(
    (tab: string) => {
      setActiveTab(tab);
      setSearchParams(tab === DEFAULT_ABOUT_TAB ? {} : { tab }, { replace: true });
    },
    [setSearchParams],
  );

  const { data: config } = useQuery({
    queryFn: () => apiFetch<PublicConfig>('/config'),
    queryKey: ['config'],
    staleTime: Infinity,
  });
  const { data: pollStatus } = useQuery<PollStatusResponse>({
    queryFn: fetchPollStatus,
    queryKey: ['pollStatus'],
    staleTime: 30_000,
  });
  const { data: aiStatus } = useQuery<AIStatus>({
    queryFn: fetchAIStatus,
    queryKey: ['aiStatus'],
    staleTime: 60_000,
  });
  const { data: stats } = useQuery({
    queryFn: () =>
      apiFetch<{ launches: number; testItems: number; days: number }>('/launches/stats'),
    queryKey: ['aboutStats'],
    staleTime: FIVE_MINUTES_MS,
  });

  return (
    <>
      <HeroSection pollStatus={pollStatus} stats={stats} onOpenTab={openTab} />

      <PageSection>
        <Tabs
          isFilled
          activeKey={activeTab}
          className="app-about-tabs"
          onSelect={(_e, key) => openTab(String(key))}
        >
          <Tab eventKey="overview" title={<TabTitleText>Overview</TabTitleText>}>
            <OverviewTab
              aiStatus={aiStatus}
              config={config}
              isAdmin={isAdmin}
              pollStatus={pollStatus}
              stats={stats}
            />
          </Tab>

          <Tab eventKey="features" title={<TabTitleText>Features</TabTitleText>}>
            <FeaturesTab />
          </Tab>

          <Tab eventKey="quickstart" title={<TabTitleText>Quick Start</TabTitleText>}>
            <QuickStartTab config={config} stats={stats} />
          </Tab>

          <Tab eventKey="tips" title={<TabTitleText>Tips & Shortcuts</TabTitleText>}>
            <TipsTab />
          </Tab>
        </Tabs>
      </PageSection>
    </>
  );
};
