/** Link to a member profile that opens it as a dialog over the current page. Used by the navbar, side tabs and homepage. */
import { Link, useLocation, type LinkProps, type Location } from 'react-router-dom';

/** Router state that tells `App.tsx` to keep this page painted under the profile dialog. */
export type BackgroundState = { background?: Location };

/** `/profile` for the signed-in member, `/profile/:rsn` for anyone else. */
function profilePath(rsn?: string | null): string {
  return rsn ? `/profile/${encodeURIComponent(rsn)}` : '/profile';
}

/**
 * A link that opens a profile as a dialog over the current page.
 *
 * The URL still changes, so the link is shareable and a direct visit gets the full page.
 * Inside an open dialog it keeps the original background rather than stacking on itself.
 */
export function ProfileLink({ rsn, ...rest }: Omit<LinkProps, 'to'> & { rsn?: string | null }) {
  const location = useLocation();
  const background = (location.state as BackgroundState | null)?.background ?? location;
  return <Link to={profilePath(rsn)} state={{ background } satisfies BackgroundState} {...rest} />;
}
