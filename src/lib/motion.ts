import type { Transition } from 'motion/react';

/**
 * Exit-only motion tokens. Entrance styling stays exactly as authored in the
 * existing CSS/Tailwind classes; these values only make dismissals animate
 * before unmount through Motion for React.
 */
export const EASE_ENTER = [0.22, 1, 0.36, 1] as const;
export const EASE_EXIT = [0.4, 0, 1, 1] as const;

export const enterTransition: Transition = {
  duration: 0.2,
  ease: EASE_ENTER as unknown as Transition['ease'],
};

export const exitTransition: Transition = {
  duration: 0.12,
  ease: EASE_EXIT as unknown as Transition['ease'],
};

export const fadeInitial = { opacity: 0 };
export const fadeAnimate = { opacity: 1 };

export const scaleInitial = { opacity: 0, scale: 0.96 };
export const scaleAnimate = { opacity: 1, scale: 1 };
export const scaleExit = { opacity: 0, scale: 0.97, transition: exitTransition };
export const menuExit = { opacity: 0, scale: 0.96, transition: exitTransition };
