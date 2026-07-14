import { type ReportPollStatus, type ReportPollStep } from '@cnv-monitor/shared';

import { logger } from '../logger';

const log = logger.child({ module: 'TeamReport:PollState' });

const RESET_TIMEOUT_MS = 60_000;
const GLOBAL_KEY = '__global__';

const STEP_PROGRESS: Record<ReportPollStep, number> = {
  'ai-mapping': 70,
  'ai-summary': 85,
  github: 10,
  gitlab: 25,
  idle: 0,
  jira: 40,
  saving: 95,
  sheets: 55,
};

const createIdleState = (): ReportPollStatus => ({
  completedAt: null,
  currentStep: 'idle',
  error: null,
  logs: [],
  progress: 0,
  startedAt: null,
  status: 'idle',
});

const states = new Map<string, ReportPollStatus>();
const resetTimers = new Map<string, ReturnType<typeof setTimeout>>();
const abortControllers = new Map<string, AbortController>();

let currentPollComponent: string | undefined;

export const setCurrentPollComponent = (component?: string): void => {
  currentPollComponent = component;
};

const resolveKey = (component?: string): string => component ?? currentPollComponent ?? GLOBAL_KEY;

export const getReportPollStatus = (component?: string): ReportPollStatus => {
  const state = states.get(resolveKey(component)) ?? createIdleState();
  return { ...state, logs: [...state.logs] };
};

export const getAllPollStatuses = (): Record<string, ReportPollStatus> => {
  const result: Record<string, ReportPollStatus> = {};
  for (const [key, state] of states) {
    result[key] = { ...state, logs: [...state.logs] };
  }
  return result;
};

export const isReportPollRunning = (component?: string): boolean => {
  const key = resolveKey(component);
  return states.get(key)?.status === 'running';
};

export const isAnyPollRunning = (): boolean => {
  for (const state of states.values()) {
    if (state.status === 'running') return true;
  }
  return false;
};

export const startReportPoll = (component?: string): void => {
  const key = resolveKey(component);
  const existing = resetTimers.get(key);
  if (existing) {
    clearTimeout(existing);
    resetTimers.delete(key);
  }
  states.set(key, {
    completedAt: null,
    currentStep: 'github',
    error: null,
    logs: [],
    progress: 0,
    startedAt: new Date().toISOString(),
    status: 'running',
  });
  log.info({ component: component ?? 'all' }, 'Poll started');
};

export const stepReportPoll = (step: ReportPollStep, message: string, component?: string): void => {
  const key = resolveKey(component);
  const state = states.get(key);
  if (!state) return;
  state.currentStep = step;
  state.progress = STEP_PROGRESS[step];
  state.logs.push({ message, step, timestamp: new Date().toISOString() });
  log.info({ component: component ?? 'all', progress: state.progress, step }, message);
};

export const logReportPoll = (step: ReportPollStep, message: string, component?: string): void => {
  const key = resolveKey(component);
  const state = states.get(key);
  if (!state) return;
  state.logs.push({ message, step, timestamp: new Date().toISOString() });
};

export const getAbortSignal = (component?: string): AbortSignal => {
  const key = resolveKey(component);
  const controller = new AbortController();
  abortControllers.set(key, controller);
  return controller.signal;
};

export const cancelReportPoll = (component?: string): boolean => {
  const key = resolveKey(component);
  const controller = abortControllers.get(key);
  if (!controller) return false;
  controller.abort();
  abortControllers.delete(key);
  const state = states.get(key);
  if (state) {
    state.status = 'cancelled';
    state.error = 'Cancelled by user';
    state.completedAt = new Date().toISOString();
    scheduleReset(key);
  }
  log.info({ component: component ?? 'all' }, 'Poll cancelled by user');
  return true;
};

export const completeReportPoll = (component?: string): void => {
  const key = resolveKey(component);
  abortControllers.delete(key);
  const state = states.get(key);
  if (!state) return;
  state.status = 'completed';
  state.progress = 100;
  state.completedAt = new Date().toISOString();
  log.info({ component: component ?? 'all' }, 'Poll completed');
  scheduleReset(key);
};

export const failReportPoll = (error: string, component?: string): void => {
  const key = resolveKey(component);
  abortControllers.delete(key);
  const state = states.get(key);
  if (!state) return;
  state.status = 'failed';
  state.error = error;
  state.completedAt = new Date().toISOString();
  log.error({ component: component ?? 'all', error }, 'Poll failed');
  scheduleReset(key);
};

const scheduleReset = (key: string): void => {
  resetTimers.set(
    key,
    setTimeout(() => {
      states.delete(key);
      resetTimers.delete(key);
    }, RESET_TIMEOUT_MS),
  );
};
