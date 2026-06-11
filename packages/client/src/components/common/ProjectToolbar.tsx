import { Divider, ToolbarItem } from '@patternfly/react-core';

import { useProjectFilter } from '../../context/ProjectFilterContext';

import { SearchableMultiSelect } from './SearchableMultiSelect';

export const ProjectToolbar = () => {
  const { availableProjects, selectedProjects, setSelectedProjects } = useProjectFilter();

  if (availableProjects.length <= 1) {
    return null;
  }

  return (
    <>
      <ToolbarItem>
        <Divider className="app-divider-vertical" orientation={{ default: 'vertical' }} />
      </ToolbarItem>
      <ToolbarItem>
        <SearchableMultiSelect
          isCompact
          id="global-project-filter"
          options={availableProjects}
          placeholder="All Projects"
          selected={selectedProjects}
          onChange={setSelectedProjects}
        />
      </ToolbarItem>
    </>
  );
};
