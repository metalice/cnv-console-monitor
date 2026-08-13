import { type ReactNode } from 'react';

type ReportSectionProps = {
  children: ReactNode;
  included: boolean;
  label: string;
};

export const ReportSection = ({ children, included, label }: ReportSectionProps) => {
  if (!children) {
    return null;
  }

  return (
    <div
      className={`app-report-section${included ? '' : ' app-report-section--excluded'}`}
      data-section={label}
    >
      {!included && (
        <div className="app-report-section-overlay">
          <span className="app-report-section-badge">Not included in output</span>
        </div>
      )}
      {children}
    </div>
  );
};
