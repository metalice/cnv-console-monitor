import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

const VALID_TABS = new Set([
  'notifications',
  'integrations',
  'polling',
  'team-report',
  'launchers',
  'repositories',
  'users',
  'tokens',
  'about',
]);

const DEFAULT_TAB = 'notifications';
const DEFAULT_INTEGRATION_SUB = 'reportportal';

export const useSettingsPageNav = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') ?? DEFAULT_TAB;
  const initialSub = searchParams.get('sub') ?? DEFAULT_INTEGRATION_SUB;

  // Legacy deep link: Integrations → Polling is now its own top-level tab.
  const resolvedInitialTab =
    initialTab === 'integrations' && initialSub === 'polling'
      ? 'polling'
      : VALID_TABS.has(initialTab)
        ? initialTab
        : DEFAULT_TAB;

  const [activeTab, setActiveTabState] = useState(resolvedInitialTab);
  const [integrationSubTab, setIntegrationSubTabState] = useState(
    initialSub === 'polling' ? DEFAULT_INTEGRATION_SUB : initialSub,
  );

  useEffect(() => {
    if (initialTab === 'integrations' && initialSub === 'polling') {
      setSearchParams({ tab: 'polling' }, { replace: true });
    }
  }, [initialTab, initialSub, setSearchParams]);

  const setActiveTab = useCallback(
    (tab: string) => {
      setActiveTabState(tab);
      setSearchParams({ tab }, { replace: true });
    },
    [setSearchParams],
  );

  const setIntegrationSubTab = useCallback(
    (sub: string) => {
      if (sub === 'polling') {
        setActiveTabState('polling');
        setSearchParams({ tab: 'polling' }, { replace: true });
        return;
      }
      setIntegrationSubTabState(sub);
      setSearchParams({ sub, tab: 'integrations' }, { replace: true });
    },
    [setSearchParams],
  );

  return { activeTab, integrationSubTab, setActiveTab, setIntegrationSubTab };
};
