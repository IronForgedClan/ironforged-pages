/**
 * Member page for seasonal event sign-ups. The party of 5 is the centrepiece: five fixed slots, each framed in its
 * state colour, with the event strip above and ingots / invites side by side below.
 * Route /seasonal-signup: the route is public (site.home); signed-out visitors are asked to sign in.
 */
import { IngotIcon } from '@/components/IngotIcon';
import { IngotShortfallDialog } from '@/components/seasonal/IngotShortfallDialog';
import { ingotShortfall, markShortfallHandled } from '@/lib/ingotShortfall';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { StoneButton, StonePanel } from '@/components/if/Stone';
import { SeasonalFrame } from '@/components/seasonal/SeasonalFrame';
import { RsnTypeahead } from '@/components/seasonal/RsnTypeahead';
import { StaffForgeCanvas } from '@/components/staff/StaffForgeCanvas';
import { DelveMokiCanvas } from '@/pages/seasonal/DelveMokiCanvas';
import { useAuth } from '@/contexts/AuthContext';
import {
  answerGroupInvite,
  disbandMyGroup,
  fetchSignupMe,
  inviteToGroup,
  leaveMyGroup,
  removeGroupMember,
  signUp,
  withdrawSignup,
  type MemberState,
  type SignupMe,
  type SignupWindow,
} from '@/lib/seasonalSignups';

const PARTY = 5;
const BTN = 'min-h-[44px] px-4';
const UI = { fontFamily: 'var(--if-font-ui)' } as const;
const LABEL = { ...UI, color: 'var(--if-osrs-orange)' } as const;

/** Label and colour per member state; colour is spent on state only. */
const STATE: Record<MemberState, { label: string; color: string }> = {
  leader: { label: 'Leader', color: 'var(--if-osrs-yellow)' },
  accepted: { label: 'Accepted', color: 'var(--if-quest-done)' },
  pending: { label: 'Pending', color: 'var(--if-osrs-orange)' },
  not_signed_up: { label: 'Not signed up yet', color: 'var(--if-osrs-orange)' },
  declined: { label: 'Declined', color: 'var(--if-quest-none)' },
};

const when = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    : 'not set';

/** Small framed tag, coloured by meaning. Gold tags breathe with the forge glow (ambient.css). */
function Tag({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex items-center border-2 px-2 py-0.5 text-base${
        color === 'var(--if-osrs-yellow)' ? ' if-breathe' : ''
      }`}
      style={{ ...UI, color, borderColor: color }}
    >
      {children}
    </span>
  );
}

function WindowTag({
  win,
  opensAt,
  closesAt,
}: {
  win: SignupWindow;
  opensAt: string | null;
  closesAt: string | null;
}) {
  if (win === 'open')
    return <Tag color="var(--if-quest-done)">{`Open · closes ${when(closesAt)}`}</Tag>;
  if (win === 'closed') return <Tag color="var(--if-quest-none)">Sign-ups are closed</Tag>;
  return (
    <Tag color="var(--if-osrs-yellow)">
      {opensAt ? `Sign-ups open ${when(opensAt)}` : 'Sign-up dates are not set yet'}
    </Tag>
  );
}

/** Ingot balance against the entry cost, as a filled bar. */
function IngotMeter({ ingots, cost }: { ingots: number | null; cost: number }) {
  if (ingots === null)
    return <p style={{ color: 'var(--if-text-muted)' }}>Ingot balance not synced yet</p>;
  const ok = ingots >= cost;
  const color = ok ? 'var(--if-quest-done)' : 'var(--if-quest-none)';
  return (
    <div className="flex flex-col gap-2">
      <div className="h-4 w-full border-2 border-black bg-[var(--if-void)]" aria-hidden>
        <div
          className="h-full"
          style={{
            width: `${Math.min(100, (ingots / Math.max(1, cost)) * 100)}%`,
            background: color,
          }}
        />
      </div>
      <p style={{ color }}>
        {`${ingots.toLocaleString()} / ${cost.toLocaleString()} ingots ${ok ? '✓' : `✗ short by ${(cost - ingots).toLocaleString()}`}`}
      </p>
    </div>
  );
}

/** A party member's ingots with a mark for covering the entry cost; "—" when the balance is unknown. */
function MemberIngots({ ingots, canPay }: { ingots?: number | null; canPay?: boolean }) {
  if (ingots == null)
    return (
      <span className="text-sm" style={{ color: 'var(--if-text-dim)' }} aria-label="Ingots unknown">
        —
      </span>
    );
  return (
    <span
      className="max-w-full break-words text-sm"
      style={{ color: canPay ? 'var(--if-quest-done)' : 'var(--if-quest-none)' }}
      aria-label={canPay ? 'Covers the entry cost' : 'Short of the entry cost'}
    >
      <IngotIcon size={16} /> {`${ingots.toLocaleString()} ${canPay ? '✓' : 'short'}`}
    </span>
  );
}

/** @returns The sign-up page for the active seasonal event. */
export default function SeasonalSignupPage() {
  const { login } = useAuth();
  const [me, setMe] = useState<SignupMe | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [rsn, setRsn] = useState('');
  // True from a successful sign-up until the shortfall notice is dismissed.
  const [justSignedUp, setJustSignedUp] = useState(false);
  const lastAsk = useRef(Date.now());

  const load = useCallback(async () => {
    try {
      setMe(await fetchSignupMe());
      setError('');
    } catch (e) {
      const code = (e as { status?: number }).status;
      if (code === 401) setSignedOut(true);
      else if (code === 404) setError('There is no seasonal event right now.');
      else setError(e instanceof Error ? e.message : 'Could not load sign-ups.');
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  // Open/closed is always the server's answer. Before open, re-ask: each minute in the last 15 minutes,
  // every 10 minutes before that, never from a hidden tab. The device clock only sets the pace.
  const opensAt = me?.window === 'before' ? me.event?.signups_open_at : null;
  useEffect(() => {
    if (me?.window !== 'before') return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      const near = !opensAt || Date.parse(opensAt) - Date.now() < 15 * 60_000;
      const now = Date.now();
      if (near || now - lastAsk.current >= 10 * 60_000) {
        lastAsk.current = now;
        void load();
      }
    }, 60_000);
    return () => window.clearInterval(id);
  }, [me?.window, opensAt, load]);

  /** Runs a write, shows the API's message verbatim if it refuses, then reloads. Resolves true on success. */
  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
      setError('');
      await load();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const onSignUp = async () => {
    if (!(await act(signUp))) return;
    // The sign-up stands either way; the notice only appears when `act` reloaded a balance below the cost.
    markShortfallHandled();
    setJustSignedUp(true);
  };
  const onInvite = async (e: FormEvent) => {
    e.preventDefault();
    if (!rsn.trim()) return;
    if (await act(() => inviteToGroup(rsn.trim()))) setRsn('');
  };

  const status = me?.status;
  const shortfall = justSignedUp ? ingotShortfall(me) : null;
  const event = me?.event;
  const open = me?.window === 'open';
  const signedUp = !!status?.signed_up_at;
  const group = status?.group;
  const isLeader = group?.is_leader ?? false;
  const confirmThen = (message: string, fn: () => Promise<unknown>) => {
    if (window.confirm(message)) void act(fn);
  };
  const canInvite = open && signedUp && (!group || isLeader);

  // Solo players see themselves as the leader of a party of one.
  const members = group?.members ?? [{ rsn: 'You', state: 'leader' as const }];
  const confirmed = members.filter((m) => m.state === 'leader' || m.state === 'accepted').length;
  const openSlots = Math.max(0, PARTY - members.filter((m) => m.state !== 'declined').length);

  return (
    <div className="min-h-screen bg-transparent py-8">
      {shortfall && (
        <IngotShortfallDialog shortfall={shortfall} onClose={() => setJustSignedUp(false)} />
      )}
      {/* Forge | sign-ups | Doom from 1280px; narrower screens get the page alone. */}
      <div className="mx-auto w-full max-w-[1800px] px-4">
        <SeasonalFrame>
          <div className="grid grid-cols-1 gap-3 min-[1280px]:grid-cols-[minmax(0,1fr)_44rem_minmax(0,1fr)]">
            {/* mirrored so the forge mouth faces the page */}
            <div className="relative hidden h-[30rem] -scale-x-100 min-[1280px]:block">
              <StaffForgeCanvas fit={0.9} className="public-forge" />
            </div>
            <div className="mx-auto flex w-full max-w-2xl min-w-0 flex-col gap-4">
              {signedOut && (
                <StonePanel className="flex flex-col items-center gap-3 px-6 py-8 text-center text-lg">
                  <p>Sign in to use sign-ups</p>
                  <StoneButton variant="primary" className={BTN} onClick={() => login()}>
                    Sign in
                  </StoneButton>
                </StonePanel>
              )}
              {error && (
                <p
                  role="alert"
                  className="border-2 px-3 py-2"
                  style={{ color: 'var(--if-quest-none)', borderColor: 'var(--if-quest-none)' }}
                >
                  {error}
                </p>
              )}
              {event && status && (
                <>
                  {/* Event strip: name, window state and cost read at a glance. */}
                  <StonePanel className="flex flex-col gap-3 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h1 className="if-title min-w-0 break-words text-3xl">{event.name}</h1>
                      <Tag color="var(--if-osrs-yellow)">
                        <IngotIcon size={16} /> {`${event.cost.toLocaleString()} ingots`}
                      </Tag>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <WindowTag
                        win={me.window}
                        opensAt={event.signups_open_at}
                        closesAt={event.signups_close_at}
                      />
                      <span
                        style={{ color: 'var(--if-text-muted)' }}
                      >{`Event starts ${when(event.starts_at)}`}</span>
                    </div>
                    {me.window !== 'closed' && !signedUp && (
                      <div className="flex flex-col gap-2 border-t-2 border-black pt-3">
                        {open && !status.eligible && status.reason && (
                          <p
                            style={{ color: 'var(--if-quest-none)' }}
                          >{`You can't sign up: ${status.reason}`}</p>
                        )}
                        <StoneButton
                          variant="primary"
                          className={`${BTN} self-start text-lg`}
                          disabled={busy || !open}
                          onClick={onSignUp}
                        >
                          Sign up
                        </StoneButton>
                      </div>
                    )}
                  </StonePanel>

                  {signedUp && (
                    <>
                      {/* The party: five fixed slots, filled or open. */}
                      <StonePanel className="flex flex-col gap-4 p-4">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h2 className="if-title text-2xl">Your party</h2>
                          <span
                            className="text-lg"
                            style={{ ...UI, color: 'var(--if-text-muted)' }}
                          >{`${confirmed} / ${PARTY}`}</span>
                        </div>
                        <p className="-mt-2 text-sm" style={{ color: 'var(--if-text-muted)' }}>
                          {`Signed up ${when(status.signed_up_at)}`}
                        </p>
                        <ul
                          aria-label="Your group"
                          className="grid grid-cols-2 gap-2 sm:grid-cols-5"
                        >
                          {members.map((m) => {
                            const s = STATE[m.state];
                            return (
                              <li
                                key={m.rsn}
                                className={`flex min-h-28 min-w-0 flex-col items-center justify-center gap-1 border-2 bg-[var(--if-void)] p-2 text-center${
                                  m.state === 'leader' ? ' if-breathe' : ''
                                }`}
                                style={{
                                  borderColor: s.color,
                                  opacity: m.state === 'declined' ? 0.7 : 1,
                                }}
                              >
                                <span className="w-full break-words text-lg leading-tight">
                                  {m.rsn}
                                </span>
                                <span className="text-sm" style={{ ...UI, color: s.color }}>
                                  {s.label}
                                </span>
                                {group && <MemberIngots ingots={m.ingots} canPay={m.can_pay} />}
                                {open && isLeader && m.state !== 'leader' && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => act(() => removeGroupMember(m.rsn))}
                                    className="mt-1 min-h-[32px] px-2 text-sm underline decoration-dotted hover:text-[var(--if-quest-none)]"
                                    style={{ color: 'var(--if-text-muted)' }}
                                    aria-label={`Remove ${m.rsn}`}
                                  >
                                    Remove
                                  </button>
                                )}
                              </li>
                            );
                          })}
                          {Array.from({ length: openSlots }, (_, i) => (
                            <li
                              key={`open-${i}`}
                              aria-label="Open slot"
                              className="flex min-h-28 flex-col items-center justify-center gap-1 border-2 border-dashed border-[var(--if-stone-hi)] p-2 text-center"
                              style={{ color: 'var(--if-text-dim)' }}
                            >
                              <span className="text-2xl leading-none" aria-hidden>
                                +
                              </span>
                              <span className="text-sm" style={UI}>
                                Open slot
                              </span>
                            </li>
                          ))}
                        </ul>

                        {canInvite && (
                          <form onSubmit={onInvite} className="flex flex-wrap items-end gap-2">
                            <div className="flex min-w-0 flex-1 flex-col gap-1">
                              <label htmlFor="invite-rsn" style={LABEL}>
                                Invite by RSN
                              </label>
                              <RsnTypeahead
                                id="invite-rsn"
                                value={rsn}
                                onChange={setRsn}
                                inputClassName="min-h-[44px] w-full min-w-0 border-2 border-black bg-[var(--if-void)] px-2 text-[var(--if-text)] placeholder:text-[var(--if-text-dim)] focus:border-[var(--if-osrs-orange)] focus:outline-none"
                                listClassName="border-2 border-black bg-[var(--if-void)]"
                                optionClassName="hover:bg-[var(--if-stone-hi)] focus:bg-[var(--if-stone-hi)]"
                              />
                            </div>
                            <StoneButton type="submit" className={BTN} disabled={busy}>
                              Invite
                            </StoneButton>
                          </form>
                        )}
                      </StonePanel>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <StonePanel className="flex flex-col gap-3 p-4">
                          <h2 className="if-title text-xl">
                            <IngotIcon size={20} /> Ingots
                          </h2>
                          <IngotMeter ingots={status.ingots} cost={status.cost} />
                        </StonePanel>
                        <StonePanel className="flex flex-col gap-3 p-4">
                          <h2 className="if-title text-xl">Invites</h2>
                          {status.invites.length === 0 ? (
                            <p style={{ color: 'var(--if-text-muted)' }}>No invites waiting.</p>
                          ) : (
                            <ul aria-label="Invites" className="flex flex-col gap-2">
                              {status.invites.map((inv) => (
                                <li
                                  key={inv.group_id}
                                  className="flex min-w-0 flex-col gap-2 border-2 border-[var(--if-osrs-orange)] bg-[var(--if-void)] p-2"
                                >
                                  <span className="min-w-0 break-words">{`Invite from ${inv.leader_rsn ?? 'a group'}`}</span>
                                  {open && (
                                    <span className="flex gap-2">
                                      <StoneButton
                                        variant="primary"
                                        className={BTN}
                                        disabled={busy}
                                        onClick={() =>
                                          act(() => answerGroupInvite(inv.group_id, true))
                                        }
                                      >
                                        Accept
                                      </StoneButton>
                                      <StoneButton
                                        className={BTN}
                                        disabled={busy}
                                        onClick={() =>
                                          act(() => answerGroupInvite(inv.group_id, false))
                                        }
                                      >
                                        Decline
                                      </StoneButton>
                                    </span>
                                  )}
                                </li>
                              ))}
                            </ul>
                          )}
                        </StonePanel>
                      </div>

                      {open && (
                        <div className="flex flex-wrap justify-end gap-2">
                          {group && isLeader && (
                            <StoneButton
                              className={BTN}
                              disabled={busy}
                              onClick={() =>
                                confirmThen(
                                  'Disband your group? Everyone in it goes back to solo.',
                                  disbandMyGroup,
                                )
                              }
                            >
                              Disband group
                            </StoneButton>
                          )}
                          {group && !isLeader && (
                            <StoneButton
                              className={BTN}
                              disabled={busy}
                              onClick={() => act(leaveMyGroup)}
                            >
                              Leave group
                            </StoneButton>
                          )}
                          <StoneButton
                            className={BTN}
                            disabled={busy}
                            onClick={() =>
                              confirmThen(
                                isLeader
                                  ? 'Withdraw from the event? Your group passes to the next member who accepted, or disbands if nobody has.'
                                  : 'Withdraw from the event?',
                                withdrawSignup,
                              )
                            }
                          >
                            Withdraw
                          </StoneButton>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
            <DelveMokiCanvas className="hidden h-[30rem] min-[1280px]:block" />
          </div>
        </SeasonalFrame>
      </div>
    </div>
  );
}
