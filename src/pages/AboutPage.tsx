/** /about: who the clan is and where to find it. Public. */
import { StoneLink, StonePanel } from '@/components/if/Stone';
import { HERO_TAGLINE } from '@/data/homepage.mock';

/** About the clan: who we are and where to find us. Copy is meant to be edited freely. */
export function AboutPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-8">
      <StonePanel as="section" className="flex flex-col gap-4 p-5 sm:p-6">
        <h1 className="if-title text-3xl">About Iron Forged</h1>
        <p className="text-lg leading-relaxed" style={{ fontFamily: 'var(--if-font-body)' }}>
          {HERO_TAGLINE}
        </p>
      </StonePanel>

      <StonePanel as="section" className="flex flex-col gap-3 p-5 sm:p-6">
        <h2 className="if-title">What we do</h2>
        <ul
          className="flex list-disc flex-col gap-2 pl-5 text-lg leading-relaxed"
          style={{ fontFamily: 'var(--if-font-body)' }}
        >
          <li>Skill and Boss of the Week competitions, tracked on Wise Old Man.</li>
          <li>
            Clan events most weeks: masses, game nights and more, all on the calendar on the home
            page.
          </li>
          <li>Seasonal team events where the whole clan competes on a shared board.</li>
        </ul>
      </StonePanel>

      <StonePanel as="section" className="flex flex-col gap-3 p-5 sm:p-6">
        <h2 className="if-title">Join us</h2>
        <p className="text-lg leading-relaxed" style={{ fontFamily: 'var(--if-font-body)' }}>
          Everything starts in our Discord: applications, event sign-ups and the clan chat.
        </p>
        <div className="flex flex-wrap gap-3">
          <StoneLink
            variant="primary"
            href="https://discord.gg/ironforged"
            target="_blank"
            rel="noopener noreferrer"
          >
            Join the Discord
          </StoneLink>
          <StoneLink
            href="https://wiseoldman.net/groups/4446"
            target="_blank"
            rel="noopener noreferrer"
          >
            Wise Old Man group
          </StoneLink>
        </div>
      </StonePanel>
    </div>
  );
}
