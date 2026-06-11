import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { type EnrichedComponent } from '@cnv-monitor/shared';

import { useQuery } from '@tanstack/react-query';

import { apiFetch } from '../api/client';

import { usePreferences } from './PreferencesContext';
import { useProjectFilter } from './ProjectFilterContext';

type ComponentFilterContextValue = {
  availableComponents: string[];
  enrichedComponents: EnrichedComponent[];
  selectedComponent: string | undefined;
  selectedComponents: Set<string>;
  setSelectedComponents: (value: Set<string>) => void;
};

const ComponentFilterContext = createContext<ComponentFilterContextValue | null>(null);

export const ComponentFilterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { loaded: prefsLoaded, preferences, setPreference } = usePreferences();
  const { selectedProjects } = useProjectFilter();
  const [selectedComponents, setSelectedComponentsRaw] = useState(new Set<string>());

  const projectsParam = useMemo(
    () => (selectedProjects.size > 0 ? [...selectedProjects].join(',') : ''),
    [selectedProjects],
  );

  const prevProjectsRef = useRef(projectsParam);

  const initializedRef = useRef(false);
  useEffect(() => {
    if (!prefsLoaded || initializedRef.current) {
      return;
    }
    initializedRef.current = true;
    const urlComps = new URLSearchParams(window.location.search).get('components');
    if (urlComps) {
      const comps = urlComps.split(',').filter(Boolean);
      setSelectedComponentsRaw(new Set(comps));
      setPreference('dashboardComponents', comps);
    } else if (preferences.dashboardComponents?.length) {
      setSelectedComponentsRaw(new Set(preferences.dashboardComponents));
    }
  }, [prefsLoaded, preferences.dashboardComponents, setPreference]);

  const setSelectedComponents = useCallback(
    (value: Set<string>) => {
      setSelectedComponentsRaw(value);
      setPreference('dashboardComponents', [...value]);

      const url = new URL(window.location.href);
      if (value.size > 0) {
        url.searchParams.set('components', [...value].join(','));
      } else {
        url.searchParams.delete('components');
      }
      window.history.replaceState(null, '', url.pathname + (url.search || ''));
    },
    [setPreference],
  );

  useEffect(() => {
    if (prevProjectsRef.current === projectsParam) {
      return;
    }
    prevProjectsRef.current = projectsParam;
    if (selectedComponents.size > 0) {
      setSelectedComponents(new Set<string>());
    }
  }, [projectsParam, selectedComponents.size, setSelectedComponents]);

  const { data: enrichedComponents, isPlaceholderData } = useQuery({
    queryFn: () => {
      const query = projectsParam ? `?projects=${encodeURIComponent(projectsParam)}` : '';
      return apiFetch<EnrichedComponent[]>(`/launches/components${query}`);
    },
    queryKey: ['availableComponents', projectsParam],
    staleTime: 5 * 60 * 1000,
  });

  const hasProjectFilter = selectedProjects.size > 0;

  const resolvedComponents = useMemo(() => {
    if (isPlaceholderData) {
      return [];
    }
    const all = enrichedComponents ?? [];
    if (!hasProjectFilter) {
      return all;
    }
    return all.filter(comp => comp.projects.length > 0);
  }, [enrichedComponents, isPlaceholderData, hasProjectFilter]);

  const availableComponents = useMemo(
    () => resolvedComponents.map(comp => comp.name),
    [resolvedComponents],
  );

  const selectedComponent = useMemo(
    () => (selectedComponents.size === 1 ? [...selectedComponents][0] : undefined),
    [selectedComponents],
  );

  const value = useMemo<ComponentFilterContextValue>(
    () => ({
      availableComponents,
      enrichedComponents: resolvedComponents,
      selectedComponent,
      selectedComponents,
      setSelectedComponents,
    }),
    [
      selectedComponents,
      setSelectedComponents,
      availableComponents,
      resolvedComponents,
      selectedComponent,
    ],
  );

  return (
    <ComponentFilterContext.Provider value={value}>{children}</ComponentFilterContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useComponentFilter = (): ComponentFilterContextValue => {
  const ctx = useContext(ComponentFilterContext);
  if (!ctx) {
    throw new Error('useComponentFilter must be used within ComponentFilterProvider');
  }
  return ctx;
};
