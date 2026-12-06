import { useClanSkillsMeta } from '@/hooks/useClanSkillsMeta';

type ClanSkillsBrandProps = {
  className?: string;
  /** When false, omit the decorative quotation marks. */
  quoted?: boolean;
};

/**
 * Renders the configured clan-skills public brand (e.g. “John Ironforged”).
 */
export function ClanSkillsBrand({ className, quoted = true }: ClanSkillsBrandProps) {
  const { displayName } = useClanSkillsMeta();
  const label = quoted ? `\u201c${displayName}\u201d` : displayName;
  return <span className={['cs-brand', className].filter(Boolean).join(' ')}>{label}</span>;
}
