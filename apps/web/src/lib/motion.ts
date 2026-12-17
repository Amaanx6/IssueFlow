export const fast = { duration: 0.25, ease: [0.2, 0.8, 0.2, 1] } as const;
export const spring = { type: "spring", stiffness: 460, damping: 38 } as const;
export const reveal = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 4, transition: { duration: 0.15 } },
  transition: fast,
};
