import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { type PublicConfig } from '@cnv-monitor/shared';

import { useQuery } from '@tanstack/react-query';

import { apiFetch } from '../api/client';

import { usePreferences } from './PreferencesContext';

type ProjectFilterContextValue = {
  availableProjects: string[];
  selectedProject: string | undefined;
  selectedProjects: Set<string>;
  setSelectedProjects: (value: Set<string>) => void;
};

const ProjectFilterContext = createContext<ProjectFilterContextValue | null>(null);

export const ProjectFilterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { loaded: prefsLoaded, preferences, setPreference } = usePreferences();
  const [selectedProjects, setSelectedProjectsRaw] = useState(new Set<string>());

  const { data: config } = useQuery({
    queryFn: () => apiFetch<PublicConfig>('/config'),
    queryKey: ['config'],
    staleTime: 5 * 60 * 1000,
  });

  const availableProjects = useMemo(
    () => config?.jiraProjectKeys ?? (config?.jiraProjectKey ? [config.jiraProjectKey] : []),
    [config],
  );

  const initializedRef = useRef(false);
  useEffect(() => {
    if (!prefsLoaded || initializedRef.current || availableProjects.length === 0) {
      return;
    }
    initializedRef.current = true;
    const urlProjects = new URLSearchParams(window.location.search).get('projects');
    if (urlProjects) {
      const projs = urlProjects.split(',').filter(Boolean);
      setSelectedProjectsRaw(new Set(projs));
      setPreference('dashboardProjects', projs);
    } else if (preferences.dashboardProjects?.length) {
      setSelectedProjectsRaw(new Set(preferences.dashboardProjects));
    }
  }, [prefsLoaded, preferences.dashboardProjects, setPreference, availableProjects]);

  const setSelectedProjects = useCallback(
    (value: Set<string>) => {
      setSelectedProjectsRaw(value);
      setPreference('dashboardProjects', [...value]);

      const url = new URL(window.location.href);
      if (value.size > 0) {
        url.searchParams.set('projects', [...value].join(','));
      } else {
        url.searchParams.delete('projects');
      }
      window.history.replaceState(null, '', url.pathname + (url.search || ''));
    },
    [setPreference],
  );

  const selectedProject = useMemo(
    () => (selectedProjects.size === 1 ? [...selectedProjects][0] : undefined),
    [selectedProjects],
  );

  const value = useMemo<ProjectFilterContextValue>(
    () => ({
      availableProjects,
      selectedProject,
      selectedProjects,
      setSelectedProjects,
    }),
    [availableProjects, selectedProject, selectedProjects, setSelectedProjects],
  );

  return <ProjectFilterContext.Provider value={value}>{children}</ProjectFilterContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useProjectFilter = (): ProjectFilterContextValue => {
  const ctx = useContext(ProjectFilterContext);
  if (!ctx) {
    throw new Error('useProjectFilter must be used within ProjectFilterProvider');
  }
  return ctx;
};
