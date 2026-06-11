import { useCallback, useMemo, useState } from 'react';

import {
  Divider,
  MenuToggle,
  Select,
  SelectList,
  SelectOption,
  TextInput,
} from '@patternfly/react-core';

type SearchableMultiSelectProps = {
  id: string;
  selected: Set<string>;
  options: string[];
  onChange: (selected: Set<string>) => void;
  placeholder?: string;
  isDisabled?: boolean;
  isCompact?: boolean;
  maxVisible?: number;
};

const DEFAULT_MAX_VISIBLE = 50;
const MENU_MAX_HEIGHT = 280;

export const SearchableMultiSelect = ({
  id,
  isCompact,
  isDisabled,
  maxVisible = DEFAULT_MAX_VISIBLE,
  onChange,
  options,
  placeholder = 'All Projects',
  selected,
}: SearchableMultiSelectProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [filterValue, setFilterValue] = useState('');

  const filteredOptions = useMemo(() => {
    const search = filterValue.trim().toLowerCase();
    if (!search) {
      return options;
    }
    return options.filter(opt => opt.toLowerCase().includes(search));
  }, [filterValue, options]);

  const visibleOptions = useMemo(
    () => filteredOptions.slice(0, maxVisible),
    [filteredOptions, maxVisible],
  );

  const hasMore = filteredOptions.length > maxVisible;

  const displayLabel = useMemo(() => {
    if (selected.size === 0) {
      return placeholder;
    }
    if (selected.size === 1) {
      return [...selected][0];
    }
    return `${selected.size} projects`;
  }, [selected, placeholder]);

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

  return (
    <Select
      isScrollable
      id={id}
      isOpen={isOpen}
      maxMenuHeight={`${MENU_MAX_HEIGHT}px`}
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
          {displayLabel}
        </MenuToggle>
      )}
      onOpenChange={handleOpenChange}
      onSelect={(_e, val) => toggleItem(val as string)}
    >
      <div className="app-select-search-row">
        <TextInput
          aria-label="Search projects"
          id={`${id}-search`}
          placeholder={
            options.length > maxVisible ? `Search ${options.length} projects...` : 'Search...'
          }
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
            onClick={() => onChange(new Set())}
          >
            Clear
          </button>
        </div>
      )}
      <Divider />
      <SelectList>
        {visibleOptions.length === 0 ? (
          <SelectOption isDisabled value="__no_results__">
            {filterValue ? 'No matching projects' : 'No projects available'}
          </SelectOption>
        ) : (
          visibleOptions.map(opt => (
            <SelectOption hasCheckbox isSelected={selected.has(opt)} key={opt} value={opt}>
              {opt}
            </SelectOption>
          ))
        )}
        {hasMore && (
          <SelectOption isDisabled value="__more__">
            {`${filteredOptions.length - maxVisible} more — type to narrow results`}
          </SelectOption>
        )}
      </SelectList>
    </Select>
  );
};
