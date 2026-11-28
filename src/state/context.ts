import { createContext } from 'react';
import type { CommandCenter } from './types.ts';

export const CommandContext = createContext<CommandCenter | null>(null);
