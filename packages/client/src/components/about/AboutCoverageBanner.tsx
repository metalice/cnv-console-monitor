import { useNavigate } from 'react-router-dom';

import { Alert, AlertActionLink } from '@patternfly/react-core';

type AboutCoverageBannerProps = {
  coverageDays: number;
  configuredLookbackDays: number;
  launchCount: number;
  isAdmin: boolean;
};

export const AboutCoverageBanner = ({
  configuredLookbackDays,
  coverageDays,
  isAdmin,
  launchCount,
}: AboutCoverageBannerProps) => {
  const navigate = useNavigate();

  if (launchCount === 0) {
    return (
      <Alert
        isInline
        actionLinks={
          isAdmin ? (
            <AlertActionLink onClick={() => navigate('/settings?tab=polling')}>
              Fill historical data
            </AlertActionLink>
          ) : undefined
        }
        className="app-mb-lg"
        title="No launch history in the database yet"
        variant="warning"
      >
        {isAdmin
          ? `Import the last ${configuredLookbackDays} days from ReportPortal via Settings → Polling.`
          : 'Ask an admin to run Fill historical data under Settings → Polling.'}
      </Alert>
    );
  }

  if (coverageDays >= configuredLookbackDays) {
    return null;
  }

  return (
    <Alert
      isInline
      actionLinks={
        isAdmin ? (
          <AlertActionLink onClick={() => navigate('/settings?tab=polling')}>
            Open Polling settings
          </AlertActionLink>
        ) : undefined
      }
      className="app-mb-lg"
      title={`Database coverage is short (${coverageDays} / ${configuredLookbackDays} days)`}
      variant="info"
    >
      {isAdmin
        ? 'Use Fill historical data to catch up without wiping existing launches.'
        : 'Coverage looks shorter than the configured history range.'}
    </Alert>
  );
};
