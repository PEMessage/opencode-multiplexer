/**
 * Simple file logger for opencode-multiplexer
 * Writes to ~/.local/share/opencode/opencode-multiplexer.log
 */

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

const logFile = path.join(
  process.env.HOME || os.tmpdir(),
  '.local/share/opencode/opencode-multiplexer.log',
);

// Ensure directory exists
try {
  fs.mkdirSync(path.dirname(logFile), { recursive: true });
} catch {
  // Ignore
}

export function log(message: string, data?: unknown): void {
  try {
    const timestamp = new Date().toISOString();
    const logEntry = `[${timestamp}] ${message} ${data ? JSON.stringify(data) : ''}\n`;
    fs.appendFileSync(logFile, logEntry);
  } catch {
    // Silently ignore logging errors
  }
}
