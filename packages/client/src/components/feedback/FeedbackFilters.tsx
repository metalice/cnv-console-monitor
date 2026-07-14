import {
  Button,
  FormGroup,
  TextInput,
  Toolbar,
  ToolbarContent,
  ToolbarGroup,
  ToolbarItem,
} from '@patternfly/react-core';
import { DownloadIcon, SearchIcon, TimesIcon } from '@patternfly/react-icons';

import { exportFeedbackCsv } from '../../api/feedback';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

import {
  FEEDBACK_CATEGORY_LABELS,
  FEEDBACK_PRIORITY_LABELS,
  FEEDBACK_STATUS_LABELS,
} from './feedbackLabels';
import { FeedbackSelect } from './FeedbackSelect';

type FeedbackFiltersProps = {
  category: string;
  hasActiveFilters: boolean;
  onCategoryChange: (val: string) => void;
  onClearFilters: () => void;
  onPriorityChange: (val: string) => void;
  onSearchChange: (val: string) => void;
  onSortChange: (val: string) => void;
  onStatusChange: (val: string) => void;
  priority: string;
  search: string;
  sort: string;
  status: string;
};

const CATEGORY_OPTIONS = [
  { label: 'All Categories', value: '' },
  ...Object.entries(FEEDBACK_CATEGORY_LABELS).map(([value, label]) => ({ label, value })),
];

const STATUS_OPTIONS = [
  { label: 'All Statuses', value: '' },
  ...Object.entries(FEEDBACK_STATUS_LABELS).map(([value, label]) => ({ label, value })),
];

const PRIORITY_OPTIONS = [
  { label: 'All Priorities', value: '' },
  ...Object.entries(FEEDBACK_PRIORITY_LABELS).map(([value, label]) => ({ label, value })),
];

const SORT_OPTIONS = [
  { label: 'Newest First', value: 'newest' },
  { label: 'Most Voted', value: 'votes' },
];

export const FeedbackFilters = ({
  category,
  hasActiveFilters,
  onCategoryChange,
  onClearFilters,
  onPriorityChange,
  onSearchChange,
  onSortChange,
  onStatusChange,
  priority,
  search,
  sort,
  status,
}: FeedbackFiltersProps) => {
  const { isAdmin } = useAuth();
  const { addToast } = useToast();

  return (
    <Toolbar className="app-feedback-toolbar" role="toolbar">
      <ToolbarContent className="app-feedback-toolbar-content">
        <ToolbarGroup className="app-feedback-toolbar-filters">
          <ToolbarItem className="app-feedback-search">
            <FormGroup
              className="app-feedback-filter-group"
              fieldId="feedback-filter-search"
              label="Search"
            >
              <TextInput
                aria-label="Search feedback"
                customIcon={<SearchIcon />}
                id="feedback-filter-search"
                placeholder="Descriptions or submitter…"
                type="search"
                value={search}
                onChange={(_e, value) => onSearchChange(value)}
              />
            </FormGroup>
          </ToolbarItem>
          <ToolbarItem>
            <FeedbackSelect
              label="Category"
              options={CATEGORY_OPTIONS}
              value={category}
              onChange={onCategoryChange}
            />
          </ToolbarItem>
          <ToolbarItem>
            <FeedbackSelect
              label="Status"
              options={STATUS_OPTIONS}
              value={status}
              onChange={onStatusChange}
            />
          </ToolbarItem>
          <ToolbarItem>
            <FeedbackSelect
              label="Priority"
              options={PRIORITY_OPTIONS}
              value={priority}
              onChange={onPriorityChange}
            />
          </ToolbarItem>
          <ToolbarItem>
            <FeedbackSelect
              label="Sort"
              options={SORT_OPTIONS}
              value={sort}
              onChange={onSortChange}
            />
          </ToolbarItem>
          {hasActiveFilters && (
            <ToolbarItem className="app-feedback-toolbar-action">
              <Button icon={<TimesIcon />} variant="link" onClick={onClearFilters}>
                Clear filters
              </Button>
            </ToolbarItem>
          )}
        </ToolbarGroup>
        {isAdmin && (
          <ToolbarGroup align={{ default: 'alignEnd' }} className="app-feedback-toolbar-actions">
            <ToolbarItem className="app-feedback-toolbar-action">
              <Button
                icon={<DownloadIcon />}
                variant="secondary"
                onClick={() => {
                  exportFeedbackCsv().catch(() => addToast('danger', 'CSV export failed'));
                }}
              >
                Export CSV
              </Button>
            </ToolbarItem>
          </ToolbarGroup>
        )}
      </ToolbarContent>
    </Toolbar>
  );
};
