/**
 * Temporary product flags for ironforged-pages.
 * Flip these back to true when a stashed surface is ready to ship again.
 */
import { isNonProductionSiteHost } from '@/lib/api-config';

/** Events infographic maker — nav shown disabled when false; route stays gated off. */
export const INFOGRAPHIC_MAKER_ENABLED = true;

/** Seasonal sign-ups page; off once the season's teams are set. When off, its tabs show greyed out. */
export const SIGNUPS_ENABLED = false;

/** Seasonal "How to play" tab and route: staging only while the guide is rewritten for the current season. */
export const HOW_TO_PLAY_ENABLED = isNonProductionSiteHost();
