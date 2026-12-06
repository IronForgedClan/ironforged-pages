/**
 * Clan-skills — How to Participate.
 * Explains the real Skills / Leaderboard flow (not a second live board).
 */

import { Link } from 'react-router-dom';
import { BarChart3, Lock, Trophy, Users } from 'lucide-react';
import { ClanSkillsBrand } from '@/components/ClanSkillsBrand';

/** Participation steps aligned with the live Skills tab. */
const STEPS = [
  {
    title: 'Train on your account',
    body: 'Any skill XP you earn on your Iron Forged RSN after the race start counts toward the shared pool.',
  },
  {
    title: 'Gains sync in',
    body: 'Wise Old Man picks up your gains on the next sync. The Skills tab shows the clan as one account — levels, progress bars, and freezes.',
  },
  {
    title: 'Watch freezes & naming',
    body: 'When a skill hits 99 it locks (green check). Click a skill for counted-XP leaders. The Leaderboard ranks naming rights by total counted XP.',
  },
] as const;

/**
 * Explains the clan-skills XP race for members.
 *
 * @returns How-to participate content.
 */
export function ClanSkillsHowToPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:py-10">
      <header className="mb-8 text-center">
        <p className="text-xs uppercase tracking-[0.2em] text-amber-500/80">Clan event</p>
        <h1 className="mt-2 text-3xl font-semibold text-amber-200 sm:text-4xl">
          How to participate
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-stone-400">
          <ClanSkillsBrand className="text-amber-200" /> is a clan-wide race to max one shared
          account. Every skill to 99 — your XP counts automatically. You just train.
        </p>
      </header>

      <section className="forge-panel carved-panel mb-6 space-y-4 px-5 py-5">
        <h2 className="text-lg text-amber-200">The Skills tab</h2>
        <p className="text-sm leading-relaxed text-stone-400">
          Open <span className="text-stone-200">Skills</span> for the live race view: the shared
          account model on the left, the OSRS-style skill grid on the right, and race stats along
          the bottom (counted XP, frozen skills, race day, naming lead).
        </p>
        <ul className="space-y-2 text-sm text-stone-400">
          <li className="flex gap-2">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden />
            <span>
              Skills at <span className="text-emerald-300">99</span> freeze — shown with a lock and{' '}
              <span className="font-mono text-emerald-300">99 ✓</span>. Further XP is ignored.
            </span>
          </li>
          <li className="flex gap-2">
            <BarChart3 className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden />
            <span>
              Click any skill tile to see who contributed the most counted XP in that skill.
            </span>
          </li>
        </ul>
        <Link
          to="/clan-skills/skills"
          className="inline-flex items-center gap-2 rounded border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-sm text-amber-100 transition hover:bg-amber-500/20"
        >
          <BarChart3 className="h-4 w-4" />
          Open Skills
        </Link>
      </section>

      <section className="mb-6">
        <h2 className="mb-3 text-lg text-amber-200">How to help</h2>
        <ol className="grid gap-3 sm:grid-cols-3">
          {STEPS.map((step, index) => (
            <li
              key={step.title}
              className="rounded-md border border-[#5c4037] bg-[#14100e]/90 px-4 py-4"
            >
              <span className="font-mono text-2xl text-amber-500/35 tabular-nums">
                {String(index + 1).padStart(2, '0')}
              </span>
              <h3 className="mt-1 text-base text-amber-100">{step.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-stone-400">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="forge-panel carved-panel mb-6 space-y-3 px-5 py-5">
        <div className="flex items-center gap-2 text-amber-200">
          <Trophy className="h-5 w-5" />
          <h2 className="text-lg">Rules</h2>
        </div>
        <dl className="space-y-3 text-sm">
          <div className="border-b border-[#3a2a22] pb-3">
            <dt className="font-medium text-stone-200">Hard cap at 99</dt>
            <dd className="mt-1 text-stone-400">
              XP past 99 in a skill never enters the pool or the leaderboard.
            </dd>
          </div>
          <div>
            <dt className="font-medium text-stone-200">Counted XP only</dt>
            <dd className="mt-1 text-stone-400">
              Rankings use capped gains since race start — grinding a frozen skill further
              won&apos;t move you.
            </dd>
          </div>
        </dl>
        <Link
          to="/clan-skills/leaderboard"
          className="inline-flex items-center gap-2 rounded border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-sm text-amber-100 transition hover:bg-amber-500/20"
        >
          <Users className="h-4 w-4" />
          Open Leaderboard
        </Link>
      </section>

      <p className="text-center text-xs text-stone-500">
        Live progress lives on{' '}
        <Link to="/clan-skills/skills" className="text-amber-300 hover:underline">
          Skills
        </Link>
        . Naming standings live on{' '}
        <Link to="/clan-skills/leaderboard" className="text-amber-300 hover:underline">
          Leaderboard
        </Link>
        .
      </p>
    </div>
  );
}

export default ClanSkillsHowToPage;
