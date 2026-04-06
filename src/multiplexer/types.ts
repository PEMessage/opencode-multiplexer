/**
 * Multiplexer types and interfaces
 * Aligned with oh-my-opencode-slim structure
 */

export interface PaneResult {
  success: boolean;
  paneId?: string;
}

export interface Multiplexer {
  readonly type: 'tmux' | 'zellij';
  isAvailable(): Promise<boolean>;
  isInsideSession(): boolean;
  spawnPane(sessionId: string, description: string, serverUrl: string): Promise<PaneResult>;
  closePane(paneId: string): Promise<boolean>;
}

export interface MultiplexerConfig {
  type: 'tmux' | 'zellij' | 'auto' | 'none';
}

export interface SessionEvent {
  type: string;
  properties?: {
    info?: { id?: string; parentID?: string; title?: string };
    sessionID?: string;
    status?: { type: string };
  };
}

/**
 * Server health check utility
 */
export async function isServerRunning(
  serverUrl: string,
  timeoutMs = 3000,
  maxAttempts = 2,
): Promise<boolean> {
  const healthUrl = new URL('/health', serverUrl).toString();

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    let response: Response | null = null;
    try {
      response = await fetch(healthUrl, { signal: controller.signal }).catch(
        () => null,
      );
    } finally {
      clearTimeout(timeout);
    }

    if (response?.ok) {
      return true;
    }

    if (attempt < maxAttempts) {
      await new Promise((r) => setTimeout(r, 250));
    }
  }

  return false;
}
