/** Staging-only strip shown while a super admin previews another identity, with a way back. */
import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { clearPreviewAs } from '@/lib/previewAs';
import {
  describeRankValue,
  fetchPreviewOptions,
  reserveSpace,
  type PreviewOptions,
} from './previewApi';

export default function PreviewBanner() {
  const { preview, user } = useAuth();
  const [options, setOptions] = useState<PreviewOptions | null>(null);
  const isRank = preview?.as.startsWith('rank:');

  useEffect(() => {
    if (isRank) fetchPreviewOptions().then(setOptions, () => {});
  }, [isRank]);

  const active = Boolean(preview);
  useEffect(() => (active ? reserveSpace('--preview-top', '2.75rem') : undefined), [active]);

  if (!preview) return null;
  const label = isRank
    ? describeRankValue(preview.as, options)
    : preview.as === 'logged-out'
      ? 'Logged out'
      : (user?.rsn ?? user?.username ?? 'a member');

  return (
    <div className="fixed left-0 right-0 top-6 z-50 flex h-11 items-center justify-center gap-3 bg-[#5c4037] px-3 text-xs text-[#f3e8df]">
      <span className="min-w-0 truncate">
        Previewing as: <strong>{label}</strong>
      </span>
      <button
        type="button"
        onClick={() => {
          clearPreviewAs();
          window.location.reload();
        }}
        className="h-11 shrink-0 px-3 font-semibold text-[#e8a060] underline hover:bg-[#1a1512]"
      >
        Back to me
      </button>
    </div>
  );
}
