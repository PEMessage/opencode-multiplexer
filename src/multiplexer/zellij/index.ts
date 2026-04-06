/**
 * Zellij multiplexer implementation
 * Simplified from oh-my-opencode-slim - creates panes directly without tab management
 */

import { spawn } from 'bun';
import type { Multiplexer, PaneResult } from '../types';

export class ZellijMultiplexer implements Multiplexer {
  readonly type = 'zellij' as const;

  private binaryPath: string | null = null;
  private hasChecked = false;

  async isAvailable(): Promise<boolean> {
    if (this.hasChecked) {
      return this.binaryPath !== null;
    }
    this.binaryPath = await this.findBinary();
    this.hasChecked = true;
    return this.binaryPath !== null;
  }

  isInsideSession(): boolean {
    return !!process.env.ZELLIJ;
  }

  async spawnPane(
    sessionId: string,
    description: string,
    serverUrl: string,
  ): Promise<PaneResult> {
    const zellij = await this.getBinary();
    if (!zellij) {
      console.error('[zellij] spawnPane: zellij binary not found');
      return { success: false };
    }

    try {
      const opencodeCmd = `opencode attach ${serverUrl} --session ${sessionId}`;
      const paneName = description.slice(0, 30).replace(/"/g, '\\"');

      // zellij run --name <name> --close-on-exit -- <cmd>
      const args = [
        'run',
        '--name',
        paneName,
        '--close-on-exit',
        '--',
        'sh',
        '-c',
        opencodeCmd,
      ];

      console.log('[zellij] spawnPane: executing', { zellij, args });

      const proc = spawn([zellij, ...args], {
        stdout: 'pipe',
        stderr: 'pipe',
      });

      const exitCode = await proc.exited;
      const stderr = await new Response(proc.stderr).text();

      console.log('[zellij] spawnPane: result', { exitCode, stderr: stderr.trim() });

      if (exitCode === 0) {
        console.log('[zellij] spawnPane: SUCCESS', { sessionId });
        // Zellij doesn't give us a pane ID like tmux does
        return { success: true, paneId: `zellij-${sessionId}` };
      }

      return { success: false };
    } catch (err) {
      console.error('[zellij] spawnPane: exception', { error: String(err) });
      return { success: false };
    }
  }

  async closePane(paneId: string): Promise<boolean> {
    if (!paneId || paneId === 'unknown') {
      return true;
    }

    const zellij = await this.getBinary();
    if (!zellij) {
      return false;
    }

    try {
      // Send Ctrl+C for graceful shutdown
      await spawn([zellij, 'action', 'write', paneId, '\u0003'], {
        stdout: 'ignore',
        stderr: 'ignore',
      }).exited;

      await new Promise((r) => setTimeout(r, 250));

      // Close the pane
      const proc = spawn(
        [zellij, 'action', 'close-pane', paneId],
        { stdout: 'pipe', stderr: 'pipe' },
      );

      const exitCode = await proc.exited;
      return exitCode === 0 || exitCode === 1;
    } catch {
      return false;
    }
  }

  private async getBinary(): Promise<string | null> {
    await this.isAvailable();
    return this.binaryPath;
  }

  private async findBinary(): Promise<string | null> {
    const cmd = process.platform === 'win32' ? 'where' : 'which';
    try {
      const proc = spawn([cmd, 'zellij'], {
        stdout: 'pipe',
        stderr: 'pipe',
      });
      if ((await proc.exited) !== 0) return null;
      const stdout = await new Response(proc.stdout).text();
      return stdout.trim().split('\n')[0] || null;
    } catch {
      return null;
    }
  }
}
