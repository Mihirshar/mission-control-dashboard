# Mission Control Dashboard 🎛️

> Live operational dashboard for AI coding agents — auto-discovers projects, tracks agents, and syncs with Mission Control state.

![Dashboard](https://img.shields.io/badge/status-live-brightgreen) ![Node.js](https://img.shields.io/badge/node-%3E%3D18-blue) ![License](https://img.shields.io/badge/license-MIT-purple)

## What It Does

**Mission Control** gives AI coding assistants (Claude Code, Antigravity, Cursor) persistent memory, personality, and project awareness across sessions. This dashboard is the cockpit.

### 🔍 Auto-Discovery
Scans your Desktop for project folders and automatically detects:
- **Tech stack** — Node.js, React, Flutter, Python, TypeScript, Firebase, Docker, etc.
- **Git status** — whether it's version-controlled
- **AI integration** — checks for `CLAUDE.md`, `.cursorrules`, or skill modules

### 🤖 Agent Tracking
Monitors all 3 supported AI coding assistants:
| Agent | Boot File | Integration |
|-------|-----------|-------------|
| Claude Code | `CLAUDE.md` | Auto-loads from directory |
| Antigravity | `SKILL.md` | Workspace skill loading |
| Cursor | `.cursorrules` | Auto-loads from project root |

### 📊 Live State
Reads Mission Control state files in real-time:
- `SESSION.md` — last session handoff
- `pulse.md` — project dashboard
- `focus.json` — attention allocation
- `.planning/ROADMAP.md` — GSD phase tracking

## Quick Start

```bash
# Clone
git clone https://github.com/Mihirshar/mission-control-dashboard.git
cd mission-control-dashboard

# Install
npm install

# Run
node server.js
# → http://localhost:8090/dashboard
```

## API Endpoints

| Endpoint | Description |
|----------|-------------|
| `GET /api/projects` | All auto-discovered projects with stack detection |
| `GET /api/agents` | AI agent availability and configuration |
| `GET /api/state` | Mission Control state (session, pulse, focus, logs) |

## Architecture

```
mission-control-dashboard/
├── server.js          # Express backend — scans Desktop + reads MC state
├── dashboard.html     # Dynamic dashboard UI
├── dashboard.css      # Premium dark-mode design
├── dashboard.js       # API fetching + rendering
├── index.html         # Showcase landing page
├── style.css          # Landing page styles
└── script.js          # Landing page interactions
```

## Configuration

Edit paths in `server.js` to match your setup:

```javascript
const DESKTOP = path.join(process.env.USERPROFILE, 'Desktop');
const MC_ROOT = 'G:\\My Drive\\Mission Control';
```

## What is Mission Control?

A file-based system that gives AI coding assistants persistent memory using nothing but markdown files on your drive:

- **Identity layer** — `SOUL.md`, `VOICE.md`, `MEMORY.md`
- **State layer** — `SESSION.md`, `pulse.md`, `focus.json`
- **Skills layer** — domain-specific `SKILL.md` per project
- **Planning layer** — GSD framework (`PROJECT.md`, `ROADMAP.md`, `STATE.md`)

No external services. No paid add-ons. Just a folder on Google Drive and a handful of markdown files.

## License

MIT
