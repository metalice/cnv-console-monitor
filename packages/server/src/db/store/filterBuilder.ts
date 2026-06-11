type FilterOptions = {
  component?: string;
  jiraProject?: string;
};

type BuiltFilters = {
  clause: string;
  params: unknown[];
  nextIdx: number;
};

type DualFilters = { aliased: string; params: unknown[]; unaliased: string };

export const buildComponentProjectFilters = (
  startIdx: number,
  filters: FilterOptions,
  alias = 'l',
): BuiltFilters => {
  let idx = startIdx;
  const parts: string[] = [];
  const params: unknown[] = [];

  if (filters.component) {
    parts.push(` AND ${alias}.component = $${idx++}`);
    params.push(filters.component);
  }
  if (filters.jiraProject) {
    parts.push(` AND ${alias}.jira_project = $${idx++}`);
    params.push(filters.jiraProject);
  }

  return { clause: parts.join(''), nextIdx: idx, params };
};

export const buildDualAliasFilters = (
  startIdx: number,
  alias: string,
  filters: FilterOptions,
): DualFilters => {
  let idx = startIdx;
  const raw: string[] = [];
  const pfx: string[] = [];
  const prm: unknown[] = [];
  if (filters.component) {
    raw.push(`AND component = $${idx}`);
    pfx.push(`AND ${alias}.component = $${idx}`);
    prm.push(filters.component);
    idx++;
  }
  if (filters.jiraProject) {
    raw.push(`AND jira_project = $${idx}`);
    pfx.push(`AND ${alias}.jira_project = $${idx}`);
    prm.push(filters.jiraProject);
    idx++;
  }
  return { aliased: pfx.join(' '), params: prm, unaliased: raw.join(' ') };
};
