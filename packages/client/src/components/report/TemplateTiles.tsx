import { REPORT_TEMPLATES, type ReportConfig, type ReportTemplateName } from '@cnv-monitor/shared';

import {
  Card,
  CardBody,
  CardTitle,
  Content,
  Gallery,
  GalleryItem,
  Label,
} from '@patternfly/react-core';
import {
  ChartBarIcon,
  ClipboardCheckIcon,
  CubesIcon,
  TachometerAltIcon,
} from '@patternfly/react-icons';

type TemplateTilesProps = {
  selected: ReportTemplateName;
  onSelect: (template: ReportTemplateName, config: ReportConfig) => void;
};

const TEMPLATE_ICONS: Record<ReportTemplateName, React.ReactNode> = {
  custom: <CubesIcon />,
  executive: <TachometerAltIcon />,
  full: <ChartBarIcon />,
  'manager-brief': <ClipboardCheckIcon />,
  'sprint-review': <ClipboardCheckIcon />,
};

export const TemplateTiles = ({ onSelect, selected }: TemplateTilesProps) => (
  <Gallery hasGutter minWidths={{ default: '200px' }}>
    {REPORT_TEMPLATES.map(tpl => (
      <GalleryItem key={tpl.key}>
        <Card
          isClickable
          isSelectable
          className={`app-report-template-tile${selected === tpl.key ? ' app-report-template-tile--selected' : ''}`}
          isSelected={selected === tpl.key}
          onClick={() => onSelect(tpl.key, tpl.config)}
        >
          <CardTitle>
            <span className="app-report-template-icon">{TEMPLATE_ICONS[tpl.key]}</span>
            {tpl.label}
            {selected === tpl.key && (
              <Label isCompact className="app-ml-xs" color="blue">
                Selected
              </Label>
            )}
          </CardTitle>
          <CardBody>
            <Content className="app-text-muted" component="small">
              {tpl.description}
            </Content>
          </CardBody>
        </Card>
      </GalleryItem>
    ))}
  </Gallery>
);
