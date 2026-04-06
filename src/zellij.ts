/**
 * Zellij multiplexer implementation
 */

import { spawn } from 'bun';
import type { Multiplexer, PaneResult } from './types';

export class ZellijMultiplexer implements Multiplexer {
  readonly type = 'zellij' as const;
  private binaryPath: string | null = null;
  private hasChecked = false;

  async isAvailable(): Promise<boolean> {
    if (this.hasChecked) return this.binaryPath !== null;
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
      console.error('[zellij] Binary not found');
      return { success: false };
    }

    try {
      // Build the attach command
      const opencodeCmd = `opencode attach ${serverUrl} --session ${sessionId}`;

      // zellij run --name <name> -- <cmd>
      const args = [
        'run',
        '--name',
        description.slice(0, 30),
        '--',
        'bash',
        '-c',
        opencodeCmd,
      ];

      const proc = spawn([zellij, ...args], {
        stdout: 'pipe',
        stderr: 'pipe',
      });

      const exitCode = await proc.exited;
      const stderr = await new Response(proc.stderr).text();

      if (exitCode === 0) {
        console.log(`[zellij] Pane spawned for session ${sessionId}`);
        // Zellij doesn't give us a pane ID like tmux does
        return { success: true, paneId: `zellij-${sessionId}` };
      }

      console.error(`[zellij] Failed to spawn pane: ${stderr.trim()}`);
      return { success: false };
    } catch (err) {
      console.error(`[zellij] Exception: ${err}`);
      return { success: false };
    }
  }

  async closePane(_paneId: string): Promise<boolean> {
    // Zellij doesn't have a direct "close pane" command
    // The pane closes when the process exits
    return true;
  }

  private async getBinary(): Promise<string | null> {
    await this.isAvailable();
    return this.binaryPath;
  }

  private async findBinary(): Promise<string | null> {
    const isWindows = process.platform === 'win32';
    const cmd = isWindows ? 'where' : 'which';

    try {
      const proc = spawn([cmd, 'zellij'], {
        stdout: 'pipe',
        stderr: 'pipe',
      });

      const exitCode = await proc.exited;
      if (exitCode !== 0) return null;

      const stdout = await new Response(proc.stdout).text();
      const path = stdout.trim().split('\n')[0];
      if (!path) return null;

      // Verify it works
      const verifyProc = spawn([path, '--version'], {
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
