/**
 * Multiplexer types and interfaces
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
