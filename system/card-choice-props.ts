interface CardChoiceProps {
  label: string;
  name: string;
  value: string;
  checked?: boolean;
  disabled?: boolean;
  hint?: string;
}

export interface CardCheckboxProps extends CardChoiceProps {
  indeterminate?: boolean;
  onChange?: (checked: boolean, value: string) => void;
}

export interface CardRadioProps extends CardChoiceProps {
  onChange?: (value: string) => void;
}
