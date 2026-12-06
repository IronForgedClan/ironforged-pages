/** RSN search box over the seasonal sign-up roster. Used by the sign-up page and the staff sign-ups page. */
import { useEffect, useState } from 'react';
import { searchSignupRoster } from '@/lib/seasonalSignups';

type Hit = { rsn: string; signed_up: boolean };

/**
 * RSN box that suggests eligible clan members as you type (2+ characters, server-side search). Used by the
 * member sign-up page (invites) and the staff Sign-ups tab (add to group). Styling comes from the caller.
 */
export function RsnTypeahead({
  id,
  value,
  onChange,
  inputClassName,
  listClassName,
  optionClassName,
  placeholder = 'Start typing a name',
  ariaLabel,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  inputClassName: string;
  listClassName: string;
  optionClassName: string;
  placeholder?: string;
  ariaLabel?: string;
}) {
  const [hits, setHits] = useState<Hit[]>([]);
  useEffect(() => {
    const q = value.trim();
    if (q.length < 2) {
      setHits([]);
      return;
    }
    let live = true;
    const t = window.setTimeout(() => {
      searchSignupRoster(q)
        .then((h) => live && setHits(h.filter((x) => x.rsn.toLowerCase() !== q.toLowerCase())))
        .catch(() => live && setHits([]));
    }, 200);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [value]);
  const pick = (name: string) => {
    onChange(name);
    setHits([]);
  };
  const listId = `${id}-hits`;

  return (
    <div className="relative min-w-0 flex-1">
      <input
        id={id}
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={12}
        autoComplete="off"
        role="combobox"
        aria-expanded={hits.length > 0}
        aria-controls={listId}
        placeholder={placeholder}
        className={inputClassName}
      />
      {hits.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Matching clan members"
          className={`absolute left-0 right-0 top-full z-10 mt-1 max-h-64 overflow-y-auto ${listClassName}`}
        >
          {hits.map((h) => (
            <li
              key={h.rsn}
              role="option"
              aria-selected={false}
              tabIndex={0}
              onClick={() => pick(h.rsn)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  pick(h.rsn);
                }
              }}
              className={`flex min-h-[44px] cursor-pointer items-center justify-between gap-2 px-2 focus:outline-none ${optionClassName}`}
            >
              <span className="min-w-0 break-words">{h.rsn}</span>
              {!h.signed_up && <span className="text-sm opacity-70">not signed up</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
