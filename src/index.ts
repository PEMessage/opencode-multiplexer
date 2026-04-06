/**
 * OpenCode Multiplexer Plugin
 *
 * Auto-spawns tmux/zellij panes for OpenCode subagent sessions.
 * Works with both OpenCode's built-in Task tool and any other
 * session creation mechanism.
 *
 * This is a minimal extraction from oh-my-opencode-slim that only
 * handles pane management without background task orchestration.
 *
 * Usage:
 *   1. Install plugin in OpenCode
 *   2. Configure multiplexer type (tmux/zellij/auto)
 *   3. When a subagent session is created, a pane automatically spawns
 *
 * Configuration (.opencode/config.json):
 *   {
 *     "multiplexer": {
 *       "type": "auto"  // "tmux" | "zellij" | "auto" | "none"
 *     }
 *   }
 */

import type { Plugin } from '@opencode-ai/plugin';
import {
  getMultiplexer,
  isServerRunning,
  type Multiplexer,
  type MultiplexerConfig,
} from './multiplexer/index.js';
import { log } from './logger.js';

interface TrackedSession {
  sessionId: string;
  paneId: string;
  parentId: string;
  title: string;
  createdAt: number;
}

interface SessionEventProperties {
  info?: { id?: string; parentID?: string; title?: string };
  sessionID?: string;
  status?: { type: string };
}

const MultiplexerPlugin: Plugin = async (ctx) => {
  const { client, directory } = ctx;
  const serverUrl = (ctx as unknown as { serverUrl?: URL }).serverUrl;
  const config = (ctx as unknown as { config?: Record<string, unknown> }).config;

  // Load config from opencode config
  const opencodeConfig = (config ?? {}) as { multiplexer?: MultiplexerConfig };
  const multiplexerConfig: MultiplexerConfig = {
    type: opencodeConfig.multiplexer?.type ?? 'auto',
  };

  // Get multiplexer instance
  const multiplexer = getMultiplexer(multiplexerConfig);
  const enabled = multiplexerConfig.type !== 'none' && multiplexer !== null;

  // Check if we're inside a multiplexer session
  const insideSession = multiplexer?.isInsideSession() ?? false;

  log('[opencode-multiplexer] initialized', {
    type: multiplexerConfig.type,
    enabled,
    insideSession,
    directory,
  });

  // If not enabled or not inside a session, return empty plugin
  if (!enabled || !insideSession) {
    return {};
  }

  // Server URL for opencode attach
  const defaultPort = process.env.OPENCODE_PORT ?? '4096';
  const attachUrl = serverUrl?.toString() ?? `http://localhost:${defaultPort}`;

  log('[opencode-multiplexer] server url configured', {
    serverUrl: attachUrl,
  });

  // Track spawned sessions
  const sessions = new Map<string, TrackedSession>();

  return {
    name: 'opencode-multiplexer',

    event: async (input: { event: { type: string; properties?: unknown } }): Promise<void> => {
      const props = input.event.properties as SessionEventProperties | undefined;
      
      // Handle session.created - spawn pane for subagents
      if (input.event.type === 'session.created') {
        const info = props?.info;
        if (!info?.id || !info?.parentID) {
          // Not a child session (no parent), skip
          return;
        }

        const sessionId = info.id;
        const parentId = info.parentID;
        const title = info.title ?? 'Subagent';

        // Skip if already tracked
        if (sessions.has(sessionId)) {
          log('[multiplexer] session already tracked', { sessionId });
          return;
        }

        log('[multiplexer] child session created, spawning pane', {
          sessionId,
          parentId,
          title,
        });

        // Check server is running before spawning (like upstream)
        const serverRunning = await isServerRunning(attachUrl);
        if (!serverRunning) {
          log('[multiplexer] server not running, skipping pane spawn', {
            serverUrl: attachUrl,
          });
          return;
        }

        // Spawn pane
        const result = await (multiplexer as Multiplexer).spawnPane(
          sessionId,
          title,
          attachUrl,
        );

        if (result.success && result.paneId) {
          const now = Date.now();
          sessions.set(sessionId, {
            sessionId,
            paneId: result.paneId,
            parentId,
            title,
            createdAt: now,
          });
          log('[multiplexer] pane spawned', {
            sessionId,
            paneId: result.paneId,
          });
        } else {
          log('[multiplexer] failed to spawn pane', {
            sessionId,
          });
        }
      }

      // Handle session.status - close pane when idle
      if (input.event.type === 'session.status') {
        const sessionId = props?.sessionID;
        if (!sessionId) return;

        const tracked = sessions.get(sessionId);
        if (!tracked) return;

        // If session is idle (completed), close the pane
        if (props?.status?.type === 'idle') {
          log('[multiplexer] closing session pane', {
            sessionId,
            paneId: tracked.paneId,
          });
          await (multiplexer as Multiplexer).closePane(tracked.paneId);
          sessions.delete(sessionId);

          if (sessions.size === 0) {
            log('[multiplexer] all sessions closed');
          }
        }
      }

      // Handle session.deleted - cleanup pane
      if (input.event.type === 'session.deleted') {
        const sessionId =
          props?.sessionID ?? props?.info?.id;
        if (!sessionId) return;

        const tracked = sessions.get(sessionId);
        if (tracked) {
          log('[multiplexer] session deleted, closing pane', {
            sessionId,
            paneId: tracked.paneId,
          });
          await (multiplexer as Multiplexer).closePane(tracked.paneId);
          sessions.delete(sessionId);
        }
      }
    },
  };
};

export default MultiplexerPlugin;
