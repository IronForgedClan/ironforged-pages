/** Shapes and constants shared by the API clients page and its parts. */

/** Mirrors API_SCOPES in ironforged-services src/lib/apiClients.js. */
export const API_SCOPES = [
  'applicants:read',
  'events:read',
  'attendance:read',
  'seasonal:read',
  'delve:read',
  'activity:read',
  'competitions:read',
  'metrics:read',
];

/** One row of GET /admin/api-clients. `expires_at` null means the key never expires. */
export type ApiClient = {
  id: string;
  name: string;
  scopes: string[];
  created_at: string;
  created_by: string | null;
  last_used_at: string | null;
  revoked_at: string | null;
  expires_at: string | null;
  issued_to: string | null;
  issued_to_name: string | null;
};

/** One entry of GET /admin/api-clients/holders: a Discord member a key can be issued to. */
export type Holder = { id: string; name: string };
