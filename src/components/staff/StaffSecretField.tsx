/** Masked secret input with show and copy buttons. Used by Web Admin and Seasonal integration. */
import { useState } from 'react';
import { Check, Copy, Eye, EyeOff } from 'lucide-react';
import { StaffButton } from './StaffButton';
import { staffSurface } from './staffTheme';

interface StaffSecretFieldProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  id?: string;
  disabled?: boolean;
}

/**
 * Masked secret input with reveal toggle and copy — for webhook URLs and similar.
 */
export function StaffSecretField({
  value,
  onChange,
  placeholder,
  id,
  disabled,
}: StaffSecretFieldProps) {
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard may be unavailable */
    }
  };

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <input
        id={id}
        type={revealed ? 'url' : 'password'}
        autoComplete="off"
        spellCheck={false}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={`${staffSurface.input} font-mono`}
      />
      <div className="flex shrink-0 gap-2">
        <StaffButton
          type="button"
          variant="ghost"
          size="sm"
          aria-label={revealed ? 'Hide webhook URL' : 'Reveal webhook URL'}
          onClick={() => setRevealed((current) => !current)}
        >
          {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          {revealed ? 'Hide' : 'Reveal'}
        </StaffButton>
        <StaffButton
          type="button"
          variant="secondary"
          size="sm"
          aria-label="Copy webhook URL"
          disabled={!value}
          onClick={copy}
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? 'Copied' : 'Copy'}
        </StaffButton>
      </div>
    </div>
  );
}
