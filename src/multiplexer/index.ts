/**
 * Multiplexer module exports
 * Aligned with oh-my-opencode-slim structure
 */

export {
  clearMultiplexerCache,
  getMultiplexer,
  startAvailabilityCheck,
} from './factory';
export { TmuxMultiplexer } from './tmux';
export { ZellijMultiplexer } from './zellij';
export type { Multiplexer, PaneResult, MultiplexerConfig, SessionEvent } from './types';
export { isServerRunning } from './types';
