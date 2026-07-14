import { FormGroup, FormSelect, FormSelectOption } from '@patternfly/react-core';

type FeedbackSelectProps = {
  label: string;
  onChange: (val: string) => void;
  options: { label: string; value: string }[];
  value: string;
};

export const FeedbackSelect = ({ label, onChange, options, value }: FeedbackSelectProps) => (
  <FormGroup
    className="app-feedback-filter-group"
    fieldId={`feedback-filter-${label.toLowerCase().replaceAll(/\s+/g, '-')}`}
    label={label}
  >
    <FormSelect
      aria-label={label}
      id={`feedback-filter-${label.toLowerCase().replaceAll(/\s+/g, '-')}`}
      value={value}
      onChange={(_e, val) => onChange(val)}
    >
      {options.map(opt => (
        <FormSelectOption key={opt.value || 'all'} label={opt.label} value={opt.value} />
      ))}
    </FormSelect>
  </FormGroup>
);
