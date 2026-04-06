# OpenCode Multiplexer Plugin

Auto-spawns tmux/zellij panes for OpenCode subagent sessions.

This is a minimal extraction from [oh-my-opencode-slim](https://github.com/alvinunreal/oh-my-opencode-slim) that **only handles pane management** without background task orchestration.

## Features

- **Zero configuration**: Works out of the box with auto-detection
- **Universal**: Supports both tmux and zellij
- **Transparent**: Works with OpenCode's built-in Task tool or any subagent creation
- **Automatic cleanup**: Closes panes when sessions complete

## Installation

```bash
# Clone to your opencode plugins directory
git clone <repo-url> ~/.config/opencode/plugins/opencode-multiplexer

# Or use opencode CLI
opencode plugin install <repo-url>
```

## Configuration

Add to your `.opencode/config.json`:

```json
{
  "multiplexer": {
    "type": "auto"
  }
}
```

### Options

- `"auto"` - Auto-detect tmux or zellij (default)
- `"tmux"` - Force tmux
- `"zellij"` - Force zellij
- `"none"` - Disable plugin

## How It Works

1. When OpenCode creates a subagent session (with `parentID`), it fires a `session.created` event
2. This plugin listens for the event and spawns a new pane in your multiplexer
3. The pane runs `opencode attach <url> --session <id>` to connect to the subagent
4. When the subagent completes (session becomes `idle`), the pane is automatically closed

## Requirements

- OpenCode running with `--port` flag (e.g., `opencode --port 4096`)
- tmux or zellij installed and running
- Must be inside a tmux/zellij session for the plugin to activate

## Development

```bash
# Install dependencies
bun install

# Build
bun run build

# Watch mode
bun run dev
```

## Differences from oh-my-opencode-slim

| Feature | oh-my-opencode-slim | opencode-multiplexer |
|---------|---------------------|----------------------|
| `background_task` tool | ✅ Yes | ❌ No |
| Permission control | ✅ Yes | ❌ No |
| Result notification | ✅ Yes | ❌ No |
| Pane management | ✅ Yes | ✅ Yes |
| Code complexity | Higher | Minimal |

This plugin is for users who **only want pane visualization** without the full background task orchestration.

## License

MIT
