/**
 * OpenCode Multiplexer Plugin
 *
 * Auto-spawns tmux/zellij panes for OpenCode subagent sessions.
 * Works with both OpenCode's built-in Task tool and any other
 * session creation mechanism.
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
import { getMultiplexer } from './factory';
import type { Multiplexer, MultiplexerConfig, SessionEvent } from './types';

interface TrackedSession {
  sessionId: string;
  paneId: string;
  parentId: string;
  title: string;
  createdAt: number;
}

const MultiplexerPlugin: Plugin = async (ctx) => {
  const { client, directory, serverUrl } = ctx;

  // Load config from opencode config
  const opencodeConfig = (ctx.config ?? {}) as { multiplexer?: MultiplexerConfig };
  const multiplexerConfig: MultiplexerConfig = {
    type: opencodeConfig.multiplexer?.type ?? 'auto',
  };

  // Get multiplexer instance
  const multiplexer = getMultiplexer(multiplexerConfig);
  const enabled = multiplexerConfig.type !== 'none' && multiplexer !== null;

  // Check if we're inside a multiplexer session
  const insideSession = multiplexer?.isInsideSession() ?? false;

  console.log('[opencode-multiplexer] initialized', {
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

  // Track spawned sessions
  const sessions = new Map<string, TrackedSession>();

  return {
    name: 'opencode-multiplexer',

    event: async ({ event }: { event: SessionEvent }): Promise<void> => {
      // Handle session.created - spawn pane for subagents
      if (event.type === 'session.created') {
        const info = event.properties?.info;
        if (!info?.id || !info?.parentID) {
          // Not a child session (no parent), skip
          return;
        }

        const sessionId = info.id;
        const parentId = info.parentID;
        const title = info.title ?? 'Subagent';

        // Skip if already tracked
        if (sessions.has(sessionId)) {
          console.log(`[multiplexer] Session already tracked: ${sessionId}`);
          return;
        }

        console.log(`[multiplexer] Spawning pane for subagent session`, {
          sessionId,
          parentId,
          title,
        });

        // Spawn pane
        const result = await multiplexer!.spawnPane(sessionId, title, attachUrl);

        if (result.success && result.paneId) {
          sessions.set(sessionId, {
            sessionId,
            paneId: result.paneId,
            parentId,
            title,
            createdAt: Date.now(),
          });
          console.log(`[multiplexer] Pane spawned: ${result.paneId}`);
        } else {
          console.error(`[multiplexer] Failed to spawn pane for ${sessionId}`);
        }
      }

      // Handle session.status - close pane when idle
      if (event.type === 'session.status') {
        const sessionId = event.properties?.sessionID;
        if (!sessionId) return;

        const tracked = sessions.get(sessionId);
        if (!tracked) return;

        // If session is idle (completed), close the pane
        if (event.properties?.status?.type === 'idle') {
          console.log(`[multiplexer] Session ${sessionId} idle, closing pane`);
          await multiplexer!.closePane(tracked.paneId);
          sessions.delete(sessionId);
        }
      }

      // Handle session.deleted - cleanup pane
      if (event.type === 'session.deleted') {
        const sessionId = event.properties?.sessionID ?? event.properties?.info?.id;
        if (!sessionId) return;

        const tracked = sessions.get(sessionId);
        if (tracked) {
          console.log(`[multiplexer] Session ${sessionId} deleted, closing pane`);
          await multiplexer!.closePane(tracked.paneId);
          sessions.delete(sessionId);
        }
      }
    },
  };
};

export default MultiplexerPlugin;
