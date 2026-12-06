/** Rows-per-page picker and numbered page buttons under the staff Users table. */
import type { Dispatch, SetStateAction } from 'react';
import { StaffButton } from '@/components/staff/StaffButton';
import { staffSurface } from '@/components/staff/staffTheme';
import { ROWS_PER_PAGE_OPTIONS, type PageToken } from './staffUsersData';

interface UsersPaginationProps {
  page: number;
  setPage: Dispatch<SetStateAction<number>>;
  totalPages: number;
  pageTokens: PageToken[];
  rowsPerPage: (typeof ROWS_PER_PAGE_OPTIONS)[number];
  setRowsPerPage: (value: (typeof ROWS_PER_PAGE_OPTIONS)[number]) => void;
}

export function UsersPagination({
  page,
  setPage,
  totalPages,
  pageTokens,
  rowsPerPage,
  setRowsPerPage,
}: UsersPaginationProps) {
  return (
    <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2">
        <label htmlFor="rows-per-page" className={`text-xs ${staffSurface.prose}`}>
          Rows per page
        </label>
        <select
          id="rows-per-page"
          value={rowsPerPage}
          onChange={(event) =>
            setRowsPerPage(Number(event.target.value) as (typeof ROWS_PER_PAGE_OPTIONS)[number])
          }
          className={`${staffSurface.select} w-auto py-1.5`}
        >
          {ROWS_PER_PAGE_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-1">
        <StaffButton
          size="sm"
          variant="secondary"
          disabled={page <= 1}
          onClick={() => setPage((current) => Math.max(1, current - 1))}
          aria-label="Previous page"
        >
          Previous
        </StaffButton>
        {pageTokens.map((token, index) =>
          token === 'ellipsis' ? (
            <span key={`ellipsis-${index}`} className="px-2 text-xs text-[#6f625a]" aria-hidden>
              …
            </span>
          ) : (
            <StaffButton
              key={token}
              size="sm"
              variant={token === page ? 'secondary' : 'ghost'}
              aria-label={`Page ${token}`}
              aria-current={token === page ? 'page' : undefined}
              onClick={() => setPage(token)}
              className={`min-w-8 px-2 ${
                token === page ? 'border-amber-500/50 bg-amber-500/15 text-amber-100' : ''
              }`}
            >
              {token}
            </StaffButton>
          ),
        )}
        <StaffButton
          size="sm"
          variant="secondary"
          disabled={page >= totalPages}
          onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
          aria-label="Next page"
        >
          Next
        </StaffButton>
      </div>
    </div>
  );
}
