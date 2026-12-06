/**
 * Resource-based access-control hooks.
 *
 * Checks a user's access to server-defined protected resources (pages, components, features)
 * via the auth gateway, with a short in-memory cache keyed per user so repeated checks across
 * a render pass don't re-hit the network.
 */

import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { API_URLS } from '@/lib/api-config';
import { jsonAuthHeaders } from '@/lib/apiClient';

/** Server description of a protected resource. */
interface ResourceInfo {
  id: string;
  type: string;
  name: string;
  is_public: boolean;
  is_active: boolean;
  require_all: boolean;
}

/** The gateway's access decision for a single resource, plus why it was reached. */
interface AccessResult {
  hasAccess: boolean;
  reason:
    | 'public'
    | 'super_admin'
    | 'has_permissions'
    | 'not_found'
    | 'not_authenticated'
    | 'missing_permissions'
    | 'no_permissions_required';
}

/** UI-facing access state for a resource, including the in-flight loading flag. */
interface ResourceAccessState {
  hasAccess: boolean;
  loading: boolean;
  reason?: string;
  resource?: ResourceInfo;
}

const accessCache = new Map<string, { result: AccessResult; timestamp: number }>();
/** How long a cached access decision stays fresh (1 minute). */
const CACHE_TTL = 60000;

/**
 * Builds a per-user cache key so decisions never leak across accounts.
 *
 * @param resourceId - The resource being checked.
 * @param userId - The current user id, or undefined when anonymous.
 * @returns A composite cache key.
 */
function getCacheKey(resourceId: string, userId?: string) {
  return `${userId ?? 'anon'}::${resourceId}`;
}

/**
 * Checks the current user's access to a single protected resource.
 *
 * @param resourceId - The resource id to check; empty grants access (nothing to gate).
 * @returns The resolving access state (`loading` until the check completes).
 */
export function useResourceAccess(resourceId: string): ResourceAccessState {
  const { user, loading: authLoading } = useAuth();
  const [state, setState] = useState<ResourceAccessState>({
    hasAccess: false,
    loading: true,
  });

  useEffect(() => {
    if (authLoading) return;

    if (!resourceId) {
      setState({ hasAccess: true, loading: false, reason: 'no_resource_specified' });
      return;
    }

    async function checkAccess() {
      const cacheKey = getCacheKey(resourceId, user?.id);
      const cached = accessCache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
        setState({
          hasAccess: cached.result.hasAccess,
          loading: false,
          reason: cached.result.reason,
        });
        return;
      }

      try {
        const headers = jsonAuthHeaders();

        const response = await fetch(`${API_URLS.AUTH}/auth/resources/check`, {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({ resources: [resourceId] }),
        });

        if (response.ok) {
          const data = await response.json();
          const result = data.results[resourceId] as AccessResult;

          accessCache.set(cacheKey, { result, timestamp: Date.now() });

          setState({
            hasAccess: result?.hasAccess ?? false,
            loading: false,
            reason: result?.reason,
          });
        } else {
          setState({ hasAccess: false, loading: false, reason: 'error' });
        }
      } catch {
        setState({ hasAccess: false, loading: false, reason: 'error' });
      }
    }

    checkAccess();
  }, [resourceId, user, authLoading]);

  return state;
}
