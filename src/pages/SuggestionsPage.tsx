/**
 * /suggestions: the member suggestion box, relayed to Discord by the gateway.
 * Any signed-in user (site.suggestions).
 */
import { FormEvent, useState } from 'react';
import { Loader2, Lightbulb, Send } from 'lucide-react';
import { API_URLS } from '@/lib/api-config';
import { jsonAuthHeaders } from '@/lib/apiClient';

/** Fixed suggestion categories shown in the dropdown. */
const SUGGESTION_CATEGORIES = [
  'Website',
  'Events',
  'Clan / Community',
  'Plugins / Tools',
  'Other',
] as const;

/** Discord embed field values cap at 1024 chars; keep the client limit aligned with the server. */
const MAX_MESSAGE_LEN = 1024;

/**
 * Member-facing suggestion box. Any signed-in member can send a suggestion for the website, events,
 * or clan. The gateway archives the suggestion and relays it to a Discord channel when a webhook is
 * configured in Web Admin. Submissions can be sent anonymously, which strips the submitter's
 * identity from both the stored record and the Discord post.
 *
 * @returns The suggestions page UI.
 */
export function SuggestionsPage() {
  const [category, setCategory] = useState<string>(SUGGESTION_CATEGORIES[0]);
  const [message, setMessage] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  /**
   * Validates the form and relays the suggestion to the gateway.
   *
   * @param event - Form submit event.
   * @returns Promise that resolves when the request completes.
   */
  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const trimmed = message.trim();
    if (!trimmed) {
      setError('Write your suggestion before submitting.');
      return;
    }
    if (trimmed.length > MAX_MESSAGE_LEN) {
      setError(`Suggestion is too long (max ${MAX_MESSAGE_LEN} characters).`);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`${API_URLS.API}/clan/suggestions`, {
        method: 'POST',
        credentials: 'include',
        headers: jsonAuthHeaders(),
        body: JSON.stringify({ category, message: trimmed, anonymous }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `Submission failed (${res.status}).`);
      }

      setSuccess('Thanks — your suggestion has been sent!');
      setMessage('');
      setAnonymous(false);
      setCategory(SUGGESTION_CATEGORIES[0]);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unknown submission error.');
    } finally {
      setIsSubmitting(false);
    }
  }

  const selectClass =
    'w-full rounded-md border border-[#5c4037] bg-[#0e0e0e] py-2 pl-3 pr-9 text-sm text-stone-100 disabled:cursor-not-allowed disabled:opacity-60';

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6">
      <div className="rounded-xl border border-[#5c4037] bg-[#171717]/90 p-4 md:p-6">
        <h1 className="flex items-center gap-2 text-xl font-semibold text-amber-300">
          <Lightbulb className="h-5 w-5 text-amber-400" />
          Suggestion Box
        </h1>
        <p className="mt-1 text-sm text-stone-300">
          Got an idea for the website, an event, or the clan? Let us know. Suggestions go straight
          to the team.
        </p>

        <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
          <div>
            <label className="mb-1 block text-xs uppercase tracking-wide text-stone-400">
              Category
            </label>
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              disabled={isSubmitting}
              className={selectClass}
            >
              {SUGGESTION_CATEGORIES.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs uppercase tracking-wide text-stone-400">
              Suggestion
            </label>
            <textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              rows={6}
              maxLength={MAX_MESSAGE_LEN}
              disabled={isSubmitting}
              className="w-full resize-y rounded-md border border-[#5c4037] bg-[#0e0e0e] px-3 py-2 text-sm text-stone-100 disabled:opacity-60"
              placeholder="Describe your idea — the more detail, the better."
            />
            <p className="mt-1 text-right text-xs text-stone-500">
              {message.trim().length}/{MAX_MESSAGE_LEN}
            </p>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-[#5c4037] bg-[#0e0e0e] px-3 py-2.5">
            <input
              type="checkbox"
              checked={anonymous}
              onChange={(event) => setAnonymous(event.target.checked)}
              disabled={isSubmitting}
              className="mt-0.5 h-4 w-4 shrink-0 accent-amber-500"
            />
            <span className="text-sm text-stone-200">
              Submit anonymously
              <span className="mt-0.5 block text-xs text-stone-400">
                Your name and RSN won't be attached to this suggestion.
              </span>
            </span>
          </label>

          <div className="flex items-center justify-end gap-3">
            <button
              type="submit"
              disabled={isSubmitting}
              className="gold-action inline-flex w-full items-center justify-center gap-2 rounded-md px-5 py-3 text-sm font-bold uppercase disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:px-4 sm:py-2 sm:text-xs"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Sending…
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" /> Send Suggestion
                </>
              )}
            </button>
          </div>
        </form>

        {error && (
          <div className="mt-4 rounded-md border border-red-500/40 bg-red-900/20 px-3 py-2 text-sm text-red-200">
            {error}
          </div>
        )}
        {success && (
          <div className="mt-4 rounded-md border border-emerald-500/40 bg-emerald-900/20 px-3 py-2 text-sm text-emerald-200">
            {success}
          </div>
        )}
      </div>
    </div>
  );
}
