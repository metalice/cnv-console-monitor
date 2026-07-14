import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import {
  Bullseye,
  Button,
  Content,
  EmptyState,
  EmptyStateActions,
  EmptyStateBody,
  EmptyStateFooter,
  Flex,
  FlexItem,
  Gallery,
  Label,
  Modal,
  ModalBody,
  ModalHeader,
  ModalVariant,
  PageSection,
  Pagination,
  Spinner,
} from '@patternfly/react-core';
import { OutlinedCommentsIcon, PlusCircleIcon, SearchIcon } from '@patternfly/react-icons';

import { FeedbackCard } from '../components/feedback/FeedbackCard';
import { FeedbackDetail } from '../components/feedback/FeedbackDetail';
import { FeedbackFilters } from '../components/feedback/FeedbackFilters';
import { feedbackCategoryLabel, feedbackStatusLabel } from '../components/feedback/feedbackLabels';
import { FeedbackStatusSummary } from '../components/feedback/FeedbackStatusSummary';
import { SatisfactionBanner } from '../components/feedback/SatisfactionBanner';
import { FeedbackModal } from '../components/modals/FeedbackModal';
import {
  useFeedbackDetail,
  useFeedbackList,
  useFeedbackStats,
  useMarkFeedbackRead,
} from '../hooks/useFeedback';

const PAGE_SIZE = 12;
const SEARCH_DEBOUNCE_MS = 300;

const parseSelectedId = (raw: string | null): number | undefined => {
  if (!raw) return undefined;
  const id = Number.parseInt(raw, 10);
  return Number.isFinite(id) && id > 0 ? id : undefined;
};

export const FeedbackPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [submitOpen, setSubmitOpen] = useState(false);
  const [searchInput, setSearchInput] = useState(searchParams.get('q') ?? '');
  const [debouncedSearch, setDebouncedSearch] = useState(searchInput.trim());

  const category = searchParams.get('category') ?? '';
  const status = searchParams.get('status') ?? '';
  const priority = searchParams.get('priority') ?? '';
  const sort = searchParams.get('sort') ?? 'newest';
  const page = Math.max(Number.parseInt(searchParams.get('page') ?? '1', 10) || 1, 1);
  const selectedId = parseSelectedId(searchParams.get('id'));

  useEffect(() => {
    document.title = 'Feedback | CNV Console Monitor';
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const patchParams = useCallback(
    (patch: Record<string, string | null>, options?: { resetPage?: boolean }) => {
      const next = new URLSearchParams(searchParams);
      for (const [key, value] of Object.entries(patch)) {
        if (value === null || value === '') {
          next.delete(key);
        } else {
          next.set(key, value);
        }
      }
      if (options?.resetPage) {
        next.delete('page');
      }
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  useEffect(() => {
    const current = searchParams.get('q') ?? '';
    if (debouncedSearch !== current) {
      patchParams({ q: debouncedSearch || null }, { resetPage: true });
    }
  }, [debouncedSearch, patchParams, searchParams]);

  const { data, isError, isPending } = useFeedbackList({
    category: category || undefined,
    limit: PAGE_SIZE,
    page,
    priority: priority || undefined,
    q: debouncedSearch || undefined,
    sort,
    status: status || undefined,
  });

  const { data: stats, isPending: statsLoading } = useFeedbackStats();

  const {
    data: detailItem,
    isError: isDetailError,
    isPending: isDetailLoading,
  } = useFeedbackDetail(selectedId);

  const markRead = useMarkFeedbackRead();

  const hasActiveFilters = Boolean(
    category || status || priority || debouncedSearch || sort !== 'newest',
  );

  const handleSelectItem = (id: number) => {
    patchParams({ id: String(id) });
    markRead.mutate(id);
  };

  const handleCloseDetail = () => {
    patchParams({ id: null });
  };

  const handleClearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setSearchParams(selectedId ? { id: String(selectedId) } : {}, { replace: true });
  };

  const resultLabel = useMemo(() => {
    if (!data) return null;
    const start = data.total === 0 ? 0 : (data.page - 1) * data.pageSize + 1;
    const end = Math.min(data.page * data.pageSize, data.total);
    return `Showing ${start}–${end} of ${data.total}`;
  }, [data]);

  const emptyIsFiltered = hasActiveFilters;

  return (
    <>
      <PageSection hasBodyWrapper={false}>
        <Flex
          alignItems={{ default: 'alignItemsFlexStart' }}
          flexWrap={{ default: 'wrap' }}
          justifyContent={{ default: 'justifyContentSpaceBetween' }}
          spaceItems={{ default: 'spaceItemsMd' }}
        >
          <FlexItem className="app-flex-1">
            <Content component="h1">Feedback Board</Content>
            <Content component="p">
              Submit bug reports, feature requests, and suggestions. Upvote items you agree with.
            </Content>
          </FlexItem>
          <FlexItem>
            <Button icon={<PlusCircleIcon />} variant="primary" onClick={() => setSubmitOpen(true)}>
              Submit feedback
            </Button>
          </FlexItem>
        </Flex>
      </PageSection>

      <PageSection hasBodyWrapper={false}>
        <SatisfactionBanner />

        <FeedbackStatusSummary
          isLoading={statsLoading}
          stats={stats}
          status={status}
          onStatusChange={value => patchParams({ status: value || null }, { resetPage: true })}
        />

        <FeedbackFilters
          category={category}
          hasActiveFilters={hasActiveFilters}
          priority={priority}
          search={searchInput}
          sort={sort}
          status={status}
          onCategoryChange={value => patchParams({ category: value || null }, { resetPage: true })}
          onClearFilters={handleClearFilters}
          onPriorityChange={value => patchParams({ priority: value || null }, { resetPage: true })}
          onSearchChange={setSearchInput}
          onSortChange={value =>
            patchParams({ sort: value === 'newest' ? null : value }, { resetPage: true })
          }
          onStatusChange={value => patchParams({ status: value || null }, { resetPage: true })}
        />

        {resultLabel && (
          <Content className="app-text-muted app-mb-sm" component="small">
            {resultLabel}
            {category && (
              <>
                {' '}
                · Category: <Label isCompact>{feedbackCategoryLabel(category)}</Label>
              </>
            )}
            {status && (
              <>
                {' '}
                · Status: <Label isCompact>{feedbackStatusLabel(status)}</Label>
              </>
            )}
          </Content>
        )}

        {isPending && (
          <Bullseye className="app-mt-lg">
            <Spinner aria-label="Loading feedback" />
          </Bullseye>
        )}

        {isError && (
          <EmptyState
            headingLevel="h2"
            icon={OutlinedCommentsIcon}
            titleText="Error loading feedback"
          >
            <EmptyStateBody>Failed to load feedback. Please try again.</EmptyStateBody>
          </EmptyState>
        )}

        {!isPending && !isError && data.items.length === 0 && emptyIsFiltered && (
          <EmptyState headingLevel="h2" icon={SearchIcon} titleText="No matching feedback">
            <EmptyStateBody>
              Nothing matches your current search or filters. Try clearing filters or adjusting your
              search.
            </EmptyStateBody>
            <EmptyStateFooter>
              <EmptyStateActions>
                <Button variant="primary" onClick={handleClearFilters}>
                  Clear filters
                </Button>
              </EmptyStateActions>
            </EmptyStateFooter>
          </EmptyState>
        )}

        {!isPending && !isError && data.items.length === 0 && !emptyIsFiltered && (
          <EmptyState headingLevel="h2" icon={OutlinedCommentsIcon} titleText="No feedback yet">
            <EmptyStateBody>
              Be the first to share a bug report, feature request, or suggestion.
            </EmptyStateBody>
            <EmptyStateFooter>
              <EmptyStateActions>
                <Button
                  icon={<PlusCircleIcon />}
                  variant="primary"
                  onClick={() => setSubmitOpen(true)}
                >
                  Submit feedback
                </Button>
              </EmptyStateActions>
            </EmptyStateFooter>
          </EmptyState>
        )}

        {data && data.items.length > 0 && (
          <>
            <Gallery hasGutter className="app-feedback-gallery">
              {data.items.map(item => (
                <FeedbackCard
                  isRead={item.isRead ?? true}
                  item={item}
                  key={item.id}
                  onSelect={handleSelectItem}
                />
              ))}
            </Gallery>
            <Pagination
              isCompact
              className="app-mt-md"
              itemCount={data.total}
              page={page}
              perPage={PAGE_SIZE}
              onSetPage={(_e, newPage) =>
                patchParams({ page: newPage <= 1 ? null : String(newPage) })
              }
            />
          </>
        )}
      </PageSection>

      {selectedId !== undefined && (
        <Modal
          isOpen
          className="app-feedback-detail-modal"
          position="top"
          variant={ModalVariant.medium}
          onClose={handleCloseDetail}
        >
          <ModalHeader
            title={
              detailItem
                ? `#${detailItem.id} · ${feedbackCategoryLabel(detailItem.category)}`
                : `Feedback #${selectedId}`
            }
          />
          <ModalBody>
            {isDetailLoading && (
              <Bullseye>
                <Spinner aria-label="Loading feedback detail" />
              </Bullseye>
            )}
            {isDetailError && (
              <EmptyState
                headingLevel="h3"
                icon={OutlinedCommentsIcon}
                titleText="Error loading feedback"
              >
                <EmptyStateBody>Could not load this feedback item.</EmptyStateBody>
              </EmptyState>
            )}
            {detailItem && <FeedbackDetail item={detailItem} />}
          </ModalBody>
        </Modal>
      )}

      <FeedbackModal isOpen={submitOpen} onClose={() => setSubmitOpen(false)} />
    </>
  );
};
