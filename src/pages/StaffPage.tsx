/**
 * /staff and everything under it: the staff shell (workspace picker, tool search, outlet).
 * Staff rank and up (staff.root); each tool route adds its own key.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useSiteAccess } from '@/hooks/useSiteAccess';
import { Check, ChevronDown, Home, Search } from 'lucide-react';
import {
  orderStaffNavItems,
  STAFF_NAV_SECTIONS,
  type StaffNavItem,
  type StaffNavSection,
} from '@/pages/staff/staffNavConfig';
import { STAFF_CONTENT_PAD } from '@/components/staff/staffTheme';
import { AnimatedOutlet } from '@/components/AnimatedOutlet';

type AccessibleSection = StaffNavSection & {
  items: StaffNavItem[];
  hasAnyAccess: boolean;
};

/**
 * Workspace picker — portaled menu so it stays opaque and clickable above page content.
 */
function WorkspaceSwitcher({
  sections,
  active,
  onSelect,
}: {
  sections: AccessibleSection[];
  active: AccessibleSection | undefined;
  onSelect: (section: AccessibleSection) => void;
}) {
  const [open, setOpen] = useState(false);
  const [menuBox, setMenuBox] = useState<{ top: number; left: number; width: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const ActiveIcon = active?.icon || Home;

  const updateMenuPosition = () => {
    const button = buttonRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    setMenuBox({
      top: rect.bottom + 6,
      left: rect.left,
      width: Math.max(rect.width, 224),
    });
  };

  useLayoutEffect(() => {
    if (!open) {
      setMenuBox(null);
      return;
    }
    updateMenuPosition();
    const onReposition = () => updateMenuPosition();
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    return () => {
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node;
      if (buttonRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const menu =
    open && menuBox
      ? createPortal(
          <ul
            ref={menuRef}
            role="listbox"
            aria-label="Staff workspace"
            className="staff-menu-pop fixed z-[80] border border-[#5c4037] bg-[#161210] py-1 shadow-[0_16px_40px_rgba(0,0,0,0.65)]"
            style={{
              top: menuBox.top,
              left: menuBox.left,
              minWidth: menuBox.width,
            }}
          >
            {sections.map((section) => {
              const Icon = section.icon;
              const selected = section.key === active?.key;
              return (
                <li
                  key={section.key}
                  role="option"
                  aria-selected={selected}
                  aria-disabled={section.disabled || undefined}
                >
                  <button
                    type="button"
                    disabled={section.disabled}
                    title={section.disabled ? section.disabledReason : undefined}
                    className={`flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm transition-colors ${
                      section.disabled
                        ? 'cursor-not-allowed text-[#d4c4b4] opacity-45'
                        : selected
                          ? 'bg-[#e24f12]/25 text-[#fff4e6]'
                          : 'text-[#d4c4b4] hover:bg-[#e8a060]/15 hover:text-[#fff4e6]'
                    }`}
                    onClick={() => {
                      onSelect(section);
                      setOpen(false);
                    }}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-[#e8a060]" aria-hidden />
                    <span className="min-w-0 flex-1 truncate font-medium">{section.title}</span>
                    {/* Phones have no hover, so the reason's gist is on the row too. */}
                    {section.disabled ? (
                      <span className="shrink-0 text-xs uppercase tracking-wide">Not in use</span>
                    ) : null}
                    {selected ? <Check className="h-3.5 w-3.5 text-[#e8a060]" aria-hidden /> : null}
                  </button>
                </li>
              );
            })}
          </ul>,
          document.body,
        )
      : null;

  return (
    <div className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center gap-2 border border-[#5c4037] bg-[#161210] px-3 py-2 text-sm font-semibold text-[#f3e8df] transition-[border-color,transform,background-color] duration-200 hover:border-[#e8a060] hover:bg-[#1c1713] active:scale-[0.98]"
      >
        <ActiveIcon className="h-4 w-4 text-[#e8a060]" aria-hidden />
        <span className="max-w-[9rem] truncate">{active?.title || 'Workspace'}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-[#7d6c60] transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden
        />
      </button>
      {menu}
    </div>
  );
}

type SearchHit = {
  to: string;
  label: string;
  workspace: string;
  icon: React.ComponentType<{ className?: string }>;
  keywords: string;
};

/**
 * Jump-to search across accessible staff tools. Portaled results stay clickable.
 */
function StaffToolSearch({ hits }: { hits: SearchHit[] }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [menuBox, setMenuBox] = useState<{ top: number; left: number; width: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return hits.slice(0, 8);
    return hits
      .filter((hit) => hit.keywords.includes(q) || hit.label.toLowerCase().includes(q))
      .slice(0, 8);
  }, [hits, query]);

  const updateMenuPosition = () => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    setMenuBox({
      top: rect.bottom + 6,
      left: rect.left,
      width: Math.max(rect.width, 280),
    });
  };

  useLayoutEffect(() => {
    if (!open) {
      setMenuBox(null);
      return;
    }
    updateMenuPosition();
    const onReposition = () => updateMenuPosition();
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    return () => {
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
  }, [open, filtered.length]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const onHotkey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    document.addEventListener('keydown', onHotkey);
    return () => document.removeEventListener('keydown', onHotkey);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node;
      if (wrapRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        inputRef.current?.blur();
      }
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const goTo = (to: string) => {
    navigate(to);
    setQuery('');
    setOpen(false);
    inputRef.current?.blur();
  };

  const menu =
    open && menuBox
      ? createPortal(
          <ul
            ref={menuRef}
            role="listbox"
            aria-label="Staff tools"
            className="staff-menu-pop fixed z-[80] max-h-80 overflow-y-auto border border-[#5c4037] bg-[#161210] py-1 shadow-[0_16px_40px_rgba(0,0,0,0.65)]"
            style={{
              top: menuBox.top,
              left: menuBox.left,
              width: menuBox.width,
            }}
          >
            {filtered.length === 0 ? (
              <li className="px-3 py-3 text-sm text-[#7d6c60]">No matching tools</li>
            ) : (
              filtered.map((hit, index) => {
                const Icon = hit.icon;
                const active = index === activeIndex;
                return (
                  <li key={hit.to} role="option" aria-selected={active}>
                    <button
                      type="button"
                      className={`flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm transition-colors ${
                        active
                          ? 'bg-[#e24f12]/25 text-[#fff4e6]'
                          : 'text-[#d4c4b4] hover:bg-[#e8a060]/15 hover:text-[#fff4e6]'
                      }`}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => goTo(hit.to)}
                    >
                      <Icon className="h-4 w-4 shrink-0 text-[#e8a060]" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{hit.label}</span>
                        <span className="staff-mono block truncate text-[10px] uppercase tracking-wider text-[#7d6c60]">
                          {hit.workspace}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>,
          document.body,
        )
      : null;

  return (
    <div ref={wrapRef} className="relative w-full sm:ml-auto sm:w-64 lg:w-72">
      <label className="sr-only" htmlFor="staff-tool-search">
        Search staff tools
      </label>
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7d6c60]"
          aria-hidden
        />
        <input
          ref={inputRef}
          id="staff-tool-search"
          type="search"
          value={query}
          autoComplete="off"
          spellCheck={false}
          placeholder="Search tools…"
          className="staff-mono w-full border border-[#5c4037] bg-[#161210] py-2 pl-8 pr-14 text-xs text-[#f3e8df] placeholder:text-[#7d6c60] transition-[border-color,background-color] duration-200 focus:border-[#e8a060] focus:outline-none focus:ring-1 focus:ring-[#e8a060]"
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setOpen(true);
              setActiveIndex((index) => Math.min(index + 1, Math.max(filtered.length - 1, 0)));
            } else if (event.key === 'ArrowUp') {
              event.preventDefault();
              setActiveIndex((index) => Math.max(index - 1, 0));
            } else if (event.key === 'Enter') {
              event.preventDefault();
              const hit = filtered[activeIndex];
              if (hit) goTo(hit.to);
            }
          }}
        />
        <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 border border-[#5c4037] px-1.5 py-0.5 font-mono text-[10px] text-[#7d6c60] sm:inline">
          {typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
            ? '⌘K'
            : 'Ctrl K'}
        </kbd>
      </div>
      {menu}
    </div>
  );
}

/**
 * Staff shell — header switcher (workspace dropdown + tool row + search).
 * No stacked nav bars, no left rail.
 */
export function StaffPage() {
  const { loading: accessLoading, canAccessRoute } = useSiteAccess();
  const location = useLocation();
  const navigate = useNavigate();

  const allSections = useMemo(() => {
    // Avoid flashing every workspace/tool before identity is known.
    if (accessLoading) return [];
    return STAFF_NAV_SECTIONS.map((section) => {
      const items = orderStaffNavItems(
        section.items.filter((item) => canAccessRoute(item.accessKey)),
      );
      return {
        ...section,
        items,
        hasAnyAccess: items.length > 0,
      };
    }).filter((section) => section.hasAnyAccess);
  }, [accessLoading, canAccessRoute]);

  const searchHits = useMemo<SearchHit[]>(
    () =>
      allSections.flatMap((section) =>
        section.items
          .filter((item) => !item.disabled)
          .map((item) => ({
            to: item.to,
            label: item.label,
            workspace: section.title,
            icon: item.icon,
            keywords: `${section.title} ${item.label} ${item.to} ${section.subtitle}`.toLowerCase(),
          })),
      ),
    [allSections],
  );

  const activeSection = useMemo(() => {
    const exactMatch = allSections.find((section) =>
      section.items.some((item) => location.pathname === item.to),
    );
    if (exactMatch) return exactMatch;

    return (
      allSections.find((section) =>
        section.items.some((item) => item.to !== '/staff' && location.pathname.startsWith(item.to)),
      ) || allSections[0]
    );
  }, [allSections, location.pathname]);

  // The Seasonal and Events consoles render their own section rail, so no tool row here.
  const showToolRow = Boolean(
    activeSection &&
    activeSection.items.length > 1 &&
    activeSection.key !== 'seasonal-team' &&
    activeSection.key !== 'events-team',
  );

  return (
    <div className="staff-ledger staff-shell">
      {/* The desk is one centred column. The old side bays held decorative
          furnace art — that was the console identity, and the app's own ember
          canvas fills the gutters now. */}
      <div className="staff-shell-grid">
        <div className={`staff-content relative z-20 min-w-0 w-full ${STAFF_CONTENT_PAD}`}>
          <div className="staff-switcher flex shrink-0 flex-col gap-3 border-b border-[#5c4037] pb-3 pt-4 sm:flex-row sm:items-center sm:gap-4">
            <WorkspaceSwitcher
              sections={allSections}
              active={activeSection}
              onSelect={(section) => {
                const landing = section.items.find((item) => item.isLanding) || section.items[0];
                if (landing) navigate(landing.to);
              }}
            />

            {showToolRow && activeSection ? (
              <nav
                aria-label={`${activeSection.title} tools`}
                className="flex min-w-0 flex-1 flex-wrap items-center gap-1"
              >
                {activeSection.items.map((item) => {
                  const Icon = item.icon;
                  if (item.disabled) {
                    return (
                      <span
                        key={item.to}
                        title={item.disabledReason || 'Unavailable'}
                        aria-disabled="true"
                        className="staff-tool-link is-disabled inline-flex cursor-not-allowed items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold uppercase tracking-wide"
                        aria-label={item.label}
                      >
                        <Icon className="h-3.5 w-3.5 opacity-60" aria-hidden />
                        <span className="staff-tool-link__label">{item.label}</span>
                      </span>
                    );
                  }
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      title={item.label}
                      aria-label={item.label}
                      end={Boolean(item.isLanding) || item.to === '/staff'}
                      className={({ isActive }) =>
                        [
                          'staff-tool-link if-hover-tab inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold uppercase tracking-wide',
                          isActive ? 'is-active' : '',
                        ].join(' ')
                      }
                    >
                      <Icon className="h-3.5 w-3.5 opacity-80" aria-hidden />
                      <span className="staff-tool-link__label">{item.label}</span>
                    </NavLink>
                  );
                })}
              </nav>
            ) : (
              <p className="staff-mono hidden min-w-0 flex-1 text-[11px] text-[#7d6c60] sm:block">
                {activeSection?.subtitle || 'Staff tools'}
              </p>
            )}

            <StaffToolSearch hits={searchHits} />
          </div>

          <div className="staff-content-scroll">
            <AnimatedOutlet />
          </div>
        </div>
      </div>
    </div>
  );
}
