/** Builds the PATCH body for an edited API client. */
import type { ApiClient } from './types';

/** The PATCH body: any of these, omitted when unchanged; `issuedTo: null` clears the holder. */
export type ClientPatch = { name?: string; scopes?: string[]; issuedTo?: string | null };

/** Builds the PATCH body from the edited values; empty when nothing changed. */
export function diffClient(
  client: ApiClient,
  next: { name: string; scopes: string[]; issuedTo: string | null },
): ClientPatch {
  const patch: ClientPatch = {};
  if (next.name !== client.name) patch.name = next.name;
  const same =
    next.scopes.length === client.scopes.length &&
    next.scopes.every((s) => client.scopes.includes(s));
  if (!same) patch.scopes = next.scopes;
  if (next.issuedTo !== client.issued_to) patch.issuedTo = next.issuedTo;
  return patch;
}
