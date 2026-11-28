import { AnimatePresence, motion } from 'framer-motion';
import { useCommandCenter } from '../state/useCommandCenter.ts';

export function HudBanner() {
  const { banner } = useCommandCenter();
  return (
    <AnimatePresence>
      {banner && (
        <motion.div
          key={banner}
          role="status"
          aria-live="polite"
          data-testid="hud-banner"
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="border border-amber-glow/55 bg-amber-glow/10 px-4 py-3 text-sm text-amber-glow"
        >
          <span className="mr-3 font-display text-[10px] tracking-[0.22em]">A.R.V.I.S.</span>
          <span>{banner}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
