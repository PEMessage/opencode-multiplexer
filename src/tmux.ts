/**
 * Tmux multiplexer implementation
 */

import { spawn } from 'bun';
import type { Multiplexer, PaneResult } from './types';

export class TmuxMultiplexer implements Multiplexer {
  readonly type = 'tmux' as const;
  private binaryPath: string | null = null;
  private hasChecked = false;

  async isAvailable(): Promise<boolean> {
    if (this.hasChecked) return this.binaryPath !== null;
    this.binaryPath = await this.findBinary();
    this.hasChecked = true;
    return this.binaryPath !== null;
  }

  isInsideSession(): boolean {
    return !!process.env.TMUX;
  }

  async spawnPane(
    sessionId: string,
    description: string,
    serverUrl: string,
  ): Promise<PaneResult> {
    const tmux = await this.getBinary();
    if (!tmux) {
      console.error('[tmux] Binary not found');
      return { success: false };
    }

    try {
      // Build the attach command: opencode attach <url> --session <id>
      const opencodeCmd = `opencode attach ${serverUrl} --session ${sessionId}`;

      // tmux split-window -h -d -P -F '#{pane_id}' <cmd>
      const args = [
        'split-window',
        '-h', // Horizontal split
        '-d', // Don't switch focus
        '-P', // Print pane info
        '-F',
        '#{pane_id}', // Format: just the pane ID
        opencodeCmd,
      ];

      const proc = spawn([tmux, ...args], {
        stdout: 'pipe',
        stderr: 'pipe',
      });

      const exitCode = await proc.exited;
      const stdout = await new Response(proc.stdout).text();
      const stderr = await new Response(proc.stderr).text();
      const paneId = stdout.trim();

      if (exitCode === 0 && paneId) {
        // Rename the pane for visibility
        const renameProc = spawn(
          [tmux, 'select-pane', '-t', paneId, '-T', description.slice(0, 30)],
          { stdout: 'ignore', stderr: 'ignore' },
        );
        await renameProc.exited;

        console.log(`[tmux] Pane spawned: ${paneId} for session ${sessionId}`);
        return { success: true, paneId };
      }

      console.error(`[tmux] Failed to spawn pane: ${stderr.trim()}`);
      return { success: false };
    } catch (err) {
      console.error(`[tmux] Exception: ${err}`);
      return { success: false };
    }
  }

  async closePane(paneId: string): Promise<boolean> {
    if (!paneId) return false;

    const tmux = await this.getBinary();
    if (!tmux) return false;

    try {
      // Send Ctrl+C for graceful shutdown
      const ctrlCProc = spawn([tmux, 'send-keys', '-t', paneId, 'C-c'], {
        stdout: 'ignore',
        stderr: 'ignore',
      });
      await ctrlCProc.exited;

      // Wait for graceful shutdown
      await new Promise((r) => setTimeout(r, 250));

      // Kill the pane
      const proc = spawn([tmux, 'kill-pane', '-t', paneId], {
        stdout: 'pipe',
        stderr: 'pipe',
      });

      const exitCode = await proc.exited;
      return exitCode === 0;
    } catch (err) {
      console.error(`[tmux] Close pane error: ${err}`);
      return false;
    }
  }

  private async getBinary(): Promise<string | null> {
    await this.isAvailable();
    return this.binaryPath;
  }

  private async findBinary(): Promise<string | null> {
    const isWindows = process.platform === 'win32';
    const cmd = isWindows ? 'where' : 'which';

    try {
      const proc = spawn([cmd, 'tmux'], {
        stdout: 'pipe',
        stderr: 'pipe',
      });

      const exitCode = await proc.exited;
      if (exitCode !== 0) return null;

      const stdout = await new Response(proc.stdout).text();
      const path = stdout.trim().split('\n')[0];
      if (!path) return null;

      // Verify it works
      const verifyProc = spawn([path, '-V'], {
        stdout: 'pipe',
        stderr: 'pipe',
      });
      const verifyExit = await verifyProc.exited;
      if (verifyExit !== 0) return null;

      return path;
    } catch {
      return null;
    }
  }
}
