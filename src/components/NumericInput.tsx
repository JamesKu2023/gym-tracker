import { isNumericDraft } from '../lib/numeric'

interface NumericInputProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  allowDecimal?: boolean
  disabled?: boolean
  'aria-label'?: string
}

export function NumericInput({
  value,
  onChange,
  placeholder,
  allowDecimal = true,
  disabled,
  'aria-label': ariaLabel,
}: NumericInputProps) {
  return (
    <input
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      enterKeyHint="done"
      disabled={disabled}
      placeholder={placeholder}
      aria-label={ariaLabel}
      value={value}
      onChange={(event) => {
        const next = event.target.value.replace(',', '.')
        if (isNumericDraft(next, allowDecimal)) onChange(next)
      }}
    />
  )
}
