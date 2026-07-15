import { useCallback, useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';

import { type AIStatus, fetchAIStatus } from '../../api/ai';
import { fetchRepositories } from '../../api/repositories';
import { fetchSettings } from '../../api/settings';

import {
  buildConnectionTestPlan,
  type ConnectionTestItem,
  countRunnableTests,
  runConnectionTest,
  type SettingsGetter,
} from './connectionTestRegistry';

type TestAllPhase = 'idle' | 'loading' | 'running' | 'done';

export type TestAllConnectionsState = {
  phase: TestAllPhase;
  items: ConnectionTestItem[];
  completed: number;
  total: number;
  runnable: number;
  remaining: number;
  isOpen: boolean;
  closeModal: () => void;
  runAll: () => Promise<void>;
  reset: () => void;
};

const summarizeResults = (
  items: ConnectionTestItem[],
): { passed: number; failed: number; skipped: number } => {
  let passed = 0;
  let failed = 0;
  let skipped = 0;
  for (const item of items) {
    if (item.status === 'success') {
      passed += 1;
    } else if (item.status === 'failed') {
      failed += 1;
    } else if (item.status === 'skipped') {
      skipped += 1;
    }
  }
  return { failed, passed, skipped };
};

export const getTestAllSummary = (items: ConnectionTestItem[]): string => {
  const { failed, passed, skipped } = summarizeResults(items);
  return `${passed} passed, ${failed} failed, ${skipped} skipped`;
};

const createSettingsGetter = (
  settings: Record<string, { value: string } | undefined>,
): SettingsGetter => {
  return (key: string): string => settings[key]?.value ?? '';
};

const runTestsSequentially = async (
  plan: ConnectionTestItem[],
  val: SettingsGetter,
  onItemStart: (item: ConnectionTestItem) => void,
  onItemComplete: (
    item: ConnectionTestItem,
    result: { message: string; status: 'success' | 'failed' },
  ) => void,
): Promise<void> => {
  const runnablePlan = plan.filter(item => item.status !== 'skipped');

  await runnablePlan.reduce(async (previous, item) => {
    await previous;
    onItemStart(item);

    try {
      const message = await runConnectionTest(item, val);
      onItemComplete(item, { message, status: 'success' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Connection failed';
      onItemComplete(item, { message, status: 'failed' });
    }
  }, Promise.resolve());
};

const emptyAiStatus = (): Pick<AIStatus, 'providers'> => ({ providers: [] });

export const useTestAllConnections = (settingsVal?: SettingsGetter): TestAllConnectionsState => {
  const queryClient = useQueryClient();
  const [phase, setPhase] = useState<TestAllPhase>('idle');
  const [items, setItems] = useState<ConnectionTestItem[]>([]);
  const [completed, setCompleted] = useState(0);
  const [isOpen, setIsOpen] = useState(false);

  const runnable = countRunnableTests(items);
  const total = items.length;
  const remaining = Math.max(0, runnable - completed);

  const reset = useCallback(() => {
    setPhase('idle');
    setItems([]);
    setCompleted(0);
  }, []);

  const closeModal = useCallback(() => {
    if (phase === 'loading' || phase === 'running') {
      return;
    }
    setIsOpen(false);
    if (phase === 'done') {
      reset();
    }
  }, [phase, reset]);

  const runAll = useCallback(async () => {
    setIsOpen(true);
    setPhase('loading');
    setCompleted(0);
    setItems([]);

    const [settingsResponse, aiStatus, repositories] = await Promise.all([
      settingsVal ? Promise.resolve(null) : fetchSettings(),
      fetchAIStatus().catch(emptyAiStatus),
      fetchRepositories().catch(() => []),
    ]);

    const val = settingsVal ?? createSettingsGetter(settingsResponse?.settings ?? {});
    const plan = buildConnectionTestPlan(
      val,
      aiStatus.providers,
      repositories.map(repo => ({ id: repo.id, name: repo.name })),
    );
    setItems(plan);
    setPhase('running');

    let finished = 0;

    await runTestsSequentially(
      plan,
      val,
      item => {
        setItems(current =>
          current.map(entry =>
            entry.id === item.id ? { ...entry, message: undefined, status: 'running' } : entry,
          ),
        );
      },
      (item, result) => {
        finished += 1;
        setCompleted(finished);
        setItems(current =>
          current.map(entry =>
            entry.id === item.id
              ? { ...entry, message: result.message, status: result.status }
              : entry,
          ),
        );
      },
    );

    setPhase('done');
    void queryClient.invalidateQueries({ queryKey: ['systemHealth'] });
    void queryClient.invalidateQueries({ queryKey: ['settings'] });
    void queryClient.invalidateQueries({ queryKey: ['repositories'] });
  }, [queryClient, settingsVal]);

  return {
    closeModal,
    completed,
    isOpen,
    items,
    phase,
    remaining,
    reset,
    runAll,
    runnable,
    total,
  };
};
