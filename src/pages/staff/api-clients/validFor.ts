/** "Valid for" choices for new and renewed API keys. */

/** Option values for "Valid for"; `none` is sent as `validDays: null`. */
export const VALID_FOR = [
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
  { value: '365', label: '1 year' },
  { value: 'none', label: 'No expiry' },
];

export const DEFAULT_VALID_FOR = '90';

/** Maps a "Valid for" option value to the API's `validDays`. */
export const toValidDays = (value: string) => (value === 'none' ? null : Number(value));
