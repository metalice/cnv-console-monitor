import { useMemo } from 'react';

import { useQuery } from '@tanstack/react-query';

import {
  fetchAIAccuracy,
  fetchClusterReliability,
  fetchDefectTypesTrend,
  fetchErrorPatterns,
  fetchFailuresByHour,
  fetchHeatmap,
  fetchTopFailures,
  fetchTrends,
  fetchTrendsByVersion,
} from '../api/launches';
import {
  buildAIMatrix,
  buildHeatmap,
  buildVersionGroups,
  computeSummaryStats,
  computeVersionHealth,
} from '../components/trends/trendUtils';
import { useComponentFilter } from '../context/ComponentFilterContext';
import { useProjectFilter } from '../context/ProjectFilterContext';

export const useTrendsQueries = () => {
  const { selectedComponent } = useComponentFilter();
  const { selectedProject } = useProjectFilter();

  const { data: trends } = useQuery({
    queryFn: () => fetchTrends('', 30, selectedComponent, selectedProject),
    queryKey: ['trends', selectedComponent, selectedProject],
  });
  const { data: versionTrends, isLoading: versionLoading } = useQuery({
    queryFn: () => fetchTrendsByVersion(30, selectedComponent, selectedProject),
    queryKey: ['trendsByVersion', selectedComponent, selectedProject],
  });
  const { data: heatmapData, isLoading: heatmapLoading } = useQuery({
    queryFn: () => fetchHeatmap(14, 20, selectedComponent, selectedProject),
    queryKey: ['heatmap', selectedComponent, selectedProject],
  });
  const { data: topFailures, isLoading: topLoading } = useQuery({
    queryFn: () => fetchTopFailures(30, 15, selectedComponent, selectedProject),
    queryKey: ['topFailures', selectedComponent, selectedProject],
  });
  const { data: aiAccuracy } = useQuery({
    queryFn: () => fetchAIAccuracy(90, selectedComponent, selectedProject),
    queryKey: ['aiAccuracy', selectedComponent, selectedProject],
  });
  const { data: clusterData } = useQuery({
    queryFn: () => fetchClusterReliability(30, selectedComponent, selectedProject),
    queryKey: ['clusterReliability', selectedComponent, selectedProject],
  });
  const { data: errorPatterns } = useQuery({
    queryFn: () => fetchErrorPatterns(30, 10, selectedComponent, selectedProject),
    queryKey: ['errorPatterns', selectedComponent, selectedProject],
  });
  const { data: defectTrend } = useQuery({
    queryFn: () => fetchDefectTypesTrend(90, selectedComponent, selectedProject),
    queryKey: ['defectTypesTrend', selectedComponent, selectedProject],
  });
  const { data: hourlyData } = useQuery({
    queryFn: () => fetchFailuresByHour(30, selectedComponent, selectedProject),
    queryKey: ['failuresByHour', selectedComponent, selectedProject],
  });

  const summaryStats = useMemo(() => computeSummaryStats(trends), [trends]);
  const versionGroups = useMemo(() => buildVersionGroups(versionTrends), [versionTrends]);
  const heatmap = useMemo(() => buildHeatmap(heatmapData), [heatmapData]);
  const aiMatrix = useMemo(() => buildAIMatrix(aiAccuracy), [aiAccuracy]);
  const versionHealth = useMemo(() => computeVersionHealth(versionTrends), [versionTrends]);

  return {
    aiMatrix,
    clusterData,
    defectTrend,
    errorPatterns,
    heatmap,
    heatmapLoading,
    hourlyData,
    summaryStats,
    topFailures,
    topLoading,
    versionGroups,
    versionHealth,
    versionLoading,
  };
};
