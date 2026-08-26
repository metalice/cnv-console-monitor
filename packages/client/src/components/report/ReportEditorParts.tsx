import { type PersonReport, type ReportConfig, type TeamReport } from '@cnv-monitor/shared';

import { DragDropContext, Draggable, Droppable, type DropResult } from '@hello-pangea/dnd';
import {
  Button,
  Card,
  CardBody,
  CardTitle,
  Content,
  Grid,
  GridItem,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Tab,
  Tabs,
  TabTitleText,
  TextArea,
  Toolbar,
  ToolbarContent,
  ToolbarItem,
} from '@patternfly/react-core';
import { CopyIcon, FileWordIcon } from '@patternfly/react-icons';

import { PersonCard } from './PersonCard';
import {
  copyAsRichText,
  formatHighlightText,
  generateDocsHtml,
  generateMarkdown,
} from './reportEditorUtils';

type ManagerHighlightsCardProps = {
  highlights: string;
  isLocked: boolean;
  onChange: (_event: unknown, value: string) => void;
};

export const ManagerHighlightsCard = ({
  highlights,
  isLocked,
  onChange,
}: ManagerHighlightsCardProps) => (
  <Card>
    <CardTitle>Manager Highlights</CardTitle>
    <CardBody>
      {isLocked ? (
        <Content className="app-report-highlights" component="p">
          {highlights ? formatHighlightText(highlights) : <em>No highlights added.</em>}
        </Content>
      ) : (
        <Tabs defaultActiveKey={0}>
          <Tab eventKey={0} title={<TabTitleText>Write</TabTitleText>}>
            <div className="app-mt-sm">
              <TextArea
                aria-label="Manager highlights"
                className="app-report-highlights-textarea"
                placeholder="Add highlights... (CNV-1234 and #42 are auto-linked)"
                rows={4}
                value={highlights}
                onChange={onChange}
              />
            </div>
          </Tab>
          <Tab eventKey={1} title={<TabTitleText>Preview</TabTitleText>}>
            <div className="app-mt-sm">
              <Content className="app-report-highlights" component="p">
                {highlights ? (
                  formatHighlightText(highlights)
                ) : (
                  <em className="app-text-muted">Nothing to preview.</em>
                )}
              </Content>
            </div>
          </Tab>
        </Tabs>
      )}
    </CardBody>
  </Card>
);

type DraggablePersonCardsProps = {
  onDragEnd: (result: DropResult) => void;
  onNotesChange: (memberId: string, notes: string) => void;
  personReports: PersonReport[];
  sections?: ReportConfig['sections'];
};

export const DraggablePersonCards = ({
  onDragEnd,
  onNotesChange,
  personReports,
  sections,
}: DraggablePersonCardsProps) => (
  <DragDropContext onDragEnd={onDragEnd}>
    <Droppable droppableId="person-cards">
      {provided => (
        <div ref={provided.innerRef} {...provided.droppableProps}>
          <Grid hasGutter>
            {personReports.map((person, idx) => (
              <Draggable draggableId={person.memberId} index={idx} key={person.memberId}>
                {dragProvided => (
                  <GridItem
                    ref={dragProvided.innerRef}
                    span={12}
                    {...dragProvided.draggableProps}
                    {...dragProvided.dragHandleProps}
                  >
                    <PersonCard
                      editable
                      personReport={person}
                      sections={sections}
                      onNotesChange={notes => onNotesChange(person.memberId, notes)}
                    />
                  </GridItem>
                )}
              </Draggable>
            ))}
            {provided.placeholder}
          </Grid>
        </div>
      )}
    </Droppable>
  </DragDropContext>
);

export type ConfirmAction = 'finalize' | 'send';

const CONFIRM_CONFIG: Record<ConfirmAction, { body: string; title: string }> = {
  finalize: {
    body: 'Once finalized, the report content will be locked. You can still send it afterward.',
    title: 'Finalize this report?',
  },
  send: {
    body: 'This will distribute the report via configured notification channels (Slack, email).',
    title: 'Send this report?',
  },
};

type ConfirmModalProps = {
  action: ConfirmAction;
  isPending: boolean;
  onClose: () => void;
  onConfirm: () => void;
};

export const ConfirmModal = ({ action, isPending, onClose, onConfirm }: ConfirmModalProps) => (
  <Modal isOpen aria-label={CONFIRM_CONFIG[action].title} variant="small" onClose={onClose}>
    <ModalHeader title={CONFIRM_CONFIG[action].title} />
    <ModalBody>{CONFIRM_CONFIG[action].body}</ModalBody>
    <ModalFooter>
      <Button isLoading={isPending} variant="primary" onClick={onConfirm}>
        Confirm
      </Button>
      <Button variant="link" onClick={onClose}>
        Cancel
      </Button>
    </ModalFooter>
  </Modal>
);

type ReportActionsToolbarProps = {
  config: ReportConfig;
  isActionPending: boolean;
  isFinalizePending: boolean;
  isLocked: boolean;
  isSent: boolean;
  isSendPending: boolean;
  onFinalize: () => void;
  onSend: () => void;
  report: TeamReport;
};

export const ReportActionsToolbar = ({
  config,
  isActionPending,
  isFinalizePending,
  isLocked,
  isSendPending,
  isSent,
  onFinalize,
  onSend,
  report,
}: ReportActionsToolbarProps) => (
  <Toolbar>
    <ToolbarContent>
      <ToolbarItem>
        <Button
          icon={<CopyIcon />}
          variant="secondary"
          onClick={() => {
            const md = generateMarkdown(report, config);
            void navigator.clipboard.writeText(md);
          }}
        >
          Copy as Markdown
        </Button>
      </ToolbarItem>
      <ToolbarItem>
        <Button
          icon={<FileWordIcon />}
          variant="secondary"
          onClick={() => copyAsRichText(generateDocsHtml(report, config))}
        >
          Copy for Docs
        </Button>
      </ToolbarItem>
      {!isLocked && (
        <ToolbarItem>
          <Button
            isDisabled={isActionPending}
            isLoading={isFinalizePending}
            variant="primary"
            onClick={onFinalize}
          >
            Finalize
          </Button>
        </ToolbarItem>
      )}
      {isSent && (
        <ToolbarItem>
          <Button
            isDisabled={isActionPending}
            isLoading={isSendPending}
            variant="primary"
            onClick={onSend}
          >
            Send
          </Button>
        </ToolbarItem>
      )}
    </ToolbarContent>
  </Toolbar>
);
