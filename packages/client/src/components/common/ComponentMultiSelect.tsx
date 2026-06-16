import { useCallback, useMemo, useState } from 'react';

import { type EnrichedComponent } from '@cnv-monitor/shared';

import {
  Divider,
  MenuToggle,
  Select,
  SelectGroup,
  SelectList,
  SelectOption,
  TextInput,
} from '@patternfly/react-core';

type ComponentGroup = {
  project: string;
  components: string[];
};

type ComponentMultiSelectProps = {
  id: string;
  selected: Set<string>;
  options: string[];
  onChange: (selected: Set<string>) => void;
  placeholder?: string;
  itemLabel?: string;
  isDisabled?: boolean;
  isCompact?: boolean;
  enrichedComponents?: EnrichedComponent[];
};

const buildGroups = (enriched: EnrichedComponent[], filter: string): ComponentGroup[] => {
  const search = filter.trim().toLowerCase();
  const projectMap = new Map<string, string[]>();

  for (const comp of enriched) {
    if (search && !comp.name.toLowerCase().includes(search)) {
      continue;
    }
    if (comp.projects.length === 0) {
      const ungrouped = projectMap.get('') ?? [];
      ungrouped.push(comp.name);
      projectMap.set('', ungrouped);
    } else {
      for (const project of comp.projects) {
        const list = projectMap.get(project) ?? [];
        list.push(comp.name);
        projectMap.set(project, list);
      }
    }
  }

  return [...projectMap.entries()]
    .toSorted(([keyA], [keyB]) => keyA.localeCompare(keyB))
    .map(([project, components]) => ({
      components: components.toSorted((compA, compB) => compA.localeCompare(compB)),
      project,
    }));
};

export const ComponentMultiSelect = ({
  enrichedComponents,
  id,
  isCompact,
  isDisabled,
  itemLabel = 'components',
  onChange,
  options,
  placeholder = 'All Components',
  selected,
}: ComponentMultiSelectProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [filterValue, setFilterValue] = useState('');

  const filteredOptions = useMemo(() => {
    const search = filterValue.trim().toLowerCase();
    if (!search) {
      return options;
    }
    return options.filter(opt => opt.toLowerCase().includes(search));
  }, [filterValue, options]);

  const groups = useMemo(
    () =>
      enrichedComponents && enrichedComponents.length > 0
        ? buildGroups(enrichedComponents, filterValue)
        : null,
    [enrichedComponents, filterValue],
  );

  const showGroups = groups !== null && groups.length > 1;

  const label = useMemo(() => {
    if (selected.size === 0) {
      return placeholder;
    }
    if (isCompact) {
      if (selected.size === 1) {
        return [...selected][0];
      }
      return itemLabel.charAt(0).toUpperCase() + itemLabel.slice(1);
    }
    if (selected.size === 1) {
      return [...selected][0];
    }
    return `${selected.size} ${itemLabel}`;
  }, [selected, placeholder, itemLabel, isCompact]);

  const toggleItem = useCallback(
    (option: string) => {
      const next = new Set(selected);
      if (next.has(option)) {
        next.delete(option);
      } else {
        next.add(option);
      }
      onChange(next);
    },
    [selected, onChange],
  );

  const handleOpenChange = useCallback((open: boolean) => {
    setIsOpen(open);
    if (!open) {
      setFilterValue('');
    }
  }, []);

  const renderOption = (opt: string, keyPrefix = '') => (
    <SelectOption
      hasCheckbox
      isSelected={selected.has(opt)}
      key={keyPrefix ? `${keyPrefix}-${opt}` : opt}
      value={opt}
    >
      {opt}
    </SelectOption>
  );

  const hasOptions = showGroups
    ? groups.some(group => group.components.length > 0)
    : filteredOptions.length > 0;

  return (
    <Select
      isScrollable
      id={id}
      isOpen={isOpen}
      maxMenuHeight="280px"
      role="menu"
      // eslint-disable-next-line react/no-unstable-nested-components
      toggle={ref => (
        <MenuToggle
          className={isCompact ? 'app-masthead-select' : 'app-min-w-200'}
          isDisabled={isDisabled}
          isExpanded={isOpen}
          ref={ref}
          variant={isCompact ? 'plainText' : 'default'}
          onClick={() => !isDisabled && setIsOpen(prev => !prev)}
        >
          {isCompact && selected.size > 0 && (
            <span className="app-masthead-badge">{selected.size}</span>
          )}
          {label}
        </MenuToggle>
      )}
      onOpenChange={handleOpenChange}
      onSelect={(_e, val) => toggleItem(val as string)}
    >
      <div className="app-select-search-row">
        <TextInput
          aria-label="Search components"
          id={`${id}-search`}
          placeholder="Search..."
          type="search"
          value={filterValue}
          onChange={(_e, val) => setFilterValue(val)}
        />
      </div>
      {selected.size > 0 && (
        <div className="app-select-all-row">
          <span className="app-select-count">{selected.size} selected</span>
          <button
            className="app-select-all-toggle"
            type="button"
            onClick={() => onChange(new Set<string>())}
          >
            Clear
          </button>
        </div>
      )}
      <Divider />
      {!hasOptions ? (
        <SelectList>
          <SelectOption isDisabled value="__no_results__">
            {filterValue ? 'No matching components' : 'No components available'}
          </SelectOption>
        </SelectList>
      ) : showGroups ? (
        groups
          .filter(group => group.components.length > 0)
          .map(group => (
            <SelectGroup key={group.project || '__ungrouped'} label={group.project || 'Other'}>
              {group.components.map(comp => renderOption(comp, group.project))}
            </SelectGroup>
          ))
      ) : (
        <SelectList>{filteredOptions.map(opt => renderOption(opt))}</SelectList>
      )}
    </Select>
  );
};
