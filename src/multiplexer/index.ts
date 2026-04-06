/**
 * Multiplexer module exports
 * Aligned with oh-my-opencode-slim structure
 */

export {
  clearMultiplexerCache,
  getMultiplexer,
  startAvailabilityCheck,
} from './factory.js';
export { TmuxMultiplexer } from './tmux/index.js';
export { ZellijMultiplexer } from './zellij/index.js';
export type { Multiplexer, PaneResult, MultiplexerConfig, SessionEvent } from './types.js';
export { isServerRunning } from './types.js';
