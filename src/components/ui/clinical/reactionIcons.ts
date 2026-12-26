import { Minus, Sprout, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react';
import type { ReactionType } from '@/types';

/** One icon per outcome, shared by the consultation form and the visit history. */
export const REACTION_ICONS: Record<ReactionType, LucideIcon> = {
  Decline: TrendingDown,
  'No Change': Minus,
  Improved: TrendingUp,
  'First Visit': Sprout,
};
