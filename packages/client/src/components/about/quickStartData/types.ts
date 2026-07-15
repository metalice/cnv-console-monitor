import { type ReactNode } from 'react';

export type GuideStep = {
  title: string;
  description: string;
  link?: { label: string; path: string };
  /** When true, step does not count toward required progress. */
  optional?: boolean;
};

export type QuickStartDef = {
  title: string;
  icon: ReactNode;
  steps: GuideStep[];
  defaultExpanded?: boolean;
};
