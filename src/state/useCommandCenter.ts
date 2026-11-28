import { useContext } from 'react';
import { CommandContext } from './context.ts';
import type { CommandCenter } from './types.ts';

export function useCommandCenter(): CommandCenter {
  const value = useContext(CommandContext);
  if (!value) throw new Error('useCommandCenter must be used within CommandProvider');
  return value;
}
