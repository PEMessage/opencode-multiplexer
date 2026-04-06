/**
 * Multiplexer factory
 * Aligned with oh-my-opencode-slim structure
 */

import type { Multiplexer, MultiplexerConfig } from './types.js';
import { TmuxMultiplexer } from './tmux/index.js';
import { ZellijMultiplexer } from './zellij/index.js';
import { log } from '../logger.js';

const multiplexerCache = new Map<string, Multiplexer>();

export function getMultiplexer(config: MultiplexerConfig): Multiplexer | null {
  const { type } = config;

  if (type === 'none') {
    return null;
  }

  // Return cached instance if available
  const cached = multiplexerCache.get(type);
  if (cached) {
    return cached;
  }

  let multiplexer: Multiplexer;
  let actualType: string;

  switch (type) {
    case 'tmux':
      multiplexer = new TmuxMultiplexer();
      actualType = 'tmux';
      break;
    case 'zellij':
      multiplexer = new ZellijMultiplexer();
      actualType = 'zellij';
      break;
    case 'auto': {
      // Auto-detect based on environment variables only
      if (process.env.TMUX) {
        multiplexer = new TmuxMultiplexer();
        actualType = 'tmux';
      } else if (process.env.ZELLIJ) {
        multiplexer = new ZellijMultiplexer();
        actualType = 'zellij';
      } else {
        // Not inside any session, disable multiplexer
        log('[multiplexer] auto: not inside any session, disabling');
        return null;
      }
      break;
    }
    default:
      log(`[multiplexer] Unknown type: ${type}`);
      return null;
  }

  // Cache the instance under the actual type (not 'auto')
  multiplexerCache.set(actualType, multiplexer);
  log(`[multiplexer] Created ${actualType} instance`);

  return multiplexer;
}

export function clearMultiplexerCache(): void {
  multiplexerCache.clear();
}

export function startAvailabilityCheck(_config: MultiplexerConfig): void {
  // Fire and forget - don't await
  // This is a placeholder for compatibility with upstream API
}
