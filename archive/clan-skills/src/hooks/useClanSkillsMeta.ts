import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { API_URLS } from '@/lib/api-config';
import {
  DEFAULT_CLAN_SKILLS_DISPLAY_NAME,
  normalizeClanSkillsDisplayName,
  readCachedClanSkillsDisplayName,
  writeCachedClanSkillsDisplayName,
} from '@/lib/clanSkillsDisplayName';
import {
  normalizeClanSkillsModelPath,
  readCachedClanSkillsModelPath,
  resolveClanSkillsModelUrl,
  writeCachedClanSkillsModelPath,
} from '@/lib/clanSkillsModelUrl';
import {
  normalizeClanSkillsVisibilityScope,
  readCachedClanSkillsVisibilityScope,
  writeCachedClanSkillsVisibilityScope,
  type ClanSkillsVisibilityScope,
} from '@/lib/clanSkillsVisibilityScope';

type ClanSkillsMeta = {
  displayName: string;
  /** Fully resolved URL for the Skills 3D viewer (API custom or bundled default). */
  modelUrl: string;
  /** True when a custom GLB is configured on the API. */
  hasCustomModel: boolean;
  visibilityScope: ClanSkillsVisibilityScope;
  loading: boolean;
  refresh: () => Promise<void>;
};

/**
 * Loads clan-skills public meta (display name, model, visibility) for nav/pages.
 * Uses localStorage for an instant first paint, then refreshes from the API.
 */
export function useClanSkillsMeta(): ClanSkillsMeta {
  const { user, loading: authLoading } = useAuth();
  const [displayName, setDisplayName] = useState(
    () => readCachedClanSkillsDisplayName() || DEFAULT_CLAN_SKILLS_DISPLAY_NAME,
  );
  const [modelPath, setModelPath] = useState<string | null>(() => readCachedClanSkillsModelPath());
  const [visibilityScope, setVisibilityScope] = useState<ClanSkillsVisibilityScope>(
    () => readCachedClanSkillsVisibilityScope() || 'admiral',
  );
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      const headers: Record<string, string> = {};
      const stagingToken = localStorage.getItem('staging_auth_token');
      if (stagingToken) headers.Authorization = `Bearer ${stagingToken}`;
      const res = await fetch(`${API_URLS.API}/clan/xp-race/visibility`, {
        credentials: 'include',
        headers,
      });
      if (!res.ok) return;
      const payload = await res.json();
      const nextName = normalizeClanSkillsDisplayName(
        payload?.displayName ?? payload?.display_name,
      );
      const nextScope = normalizeClanSkillsVisibilityScope(
        payload?.visibilityScope ?? payload?.visibility_scope,
      );
      const nextPath = normalizeClanSkillsModelPath(payload?.modelUrl ?? payload?.model_url);
      setDisplayName(nextName);
      setVisibilityScope(nextScope);
      setModelPath(nextPath);
      writeCachedClanSkillsDisplayName(nextName);
      writeCachedClanSkillsVisibilityScope(nextScope);
      writeCachedClanSkillsModelPath(nextPath);
    } catch {
      // Keep cached / default values.
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (authLoading) return;
    void refresh();
  }, [authLoading, refresh]);

  const modelUrl = useMemo(() => resolveClanSkillsModelUrl(modelPath, API_URLS.API), [modelPath]);

  return {
    displayName,
    modelUrl,
    hasCustomModel: Boolean(modelPath),
    visibilityScope,
    loading,
    refresh,
  };
}
