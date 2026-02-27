const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 8090;

// Paths
const DESKTOP = path.join(process.env.USERPROFILE || 'C:\\Users\\Sharm', 'Desktop');
const MC_ROOT = 'G:\\My Drive\\Mission Control';
const MC_STATE = path.join(MC_ROOT, 'state');
const MC_SKILLS = path.join(MC_ROOT, 'skills');
const MC_PLANNING = path.join(MC_ROOT, '.planning');

// Serve static files
app.use(express.static(__dirname));

// Convenience routes
app.get('/', (req, res) => res.redirect('/dashboard.html'));
app.get('/dashboard', (req, res) => res.redirect('/dashboard.html'));

// ===== API: Scan Desktop for projects =====
app.get('/api/projects', (req, res) => {
    const projects = [];

    // 1. Scan Desktop folders
    try {
        const entries = fs.readdirSync(DESKTOP, { withFileTypes: true });
        for (const entry of entries) {
            if (!entry.isDirectory()) continue;
            if (entry.name.startsWith('.') || entry.name === 'desktop.ini') continue;

            const fullPath = path.join(DESKTOP, entry.name);
            const project = detectProject(fullPath, entry.name);
            if (project) projects.push(project);
        }
    } catch (e) {
        console.error('Desktop scan error:', e.message);
    }

    // 2. Check Mission Control skills for registered projects
    // Alias map: Desktop folder id → skill folder name
    const skillAliases = {
        'livebuy': 'livebuy-local',
        'language-android-app': 'linguapath',
        'langiage-ap': 'linguapath',
    };
    try {
        if (fs.existsSync(MC_SKILLS)) {
            const skills = fs.readdirSync(MC_SKILLS, { withFileTypes: true });
            for (const skill of skills) {
                if (!skill.isDirectory()) continue;
                const existing = projects.find(p =>
                    p.id === skill.name ||
                    p.name.toLowerCase().replace(/\s+/g, '-') === skill.name ||
                    skillAliases[p.id] === skill.name
                );
                if (existing) {
                    existing.hasSkill = true;
                    existing.skillName = skill.name;
                    const skillPath = path.join(MC_SKILLS, skill.name, 'SKILL.md');
                    if (fs.existsSync(skillPath)) {
                        existing.skillSummary = extractFirstSection(skillPath);
                    }
                }
            }
        }
    } catch (e) {
        console.error('Skills scan error:', e.message);
    }

    // 3. Read projects.json for status overrides
    try {
        const pjPath = path.join(MC_STATE, 'projects.json');
        if (fs.existsSync(pjPath)) {
            const registry = JSON.parse(fs.readFileSync(pjPath, 'utf8'));
            if (Array.isArray(registry.projects)) {
                for (const regProj of registry.projects) {
                    const match = projects.find(p =>
                        p.name.toLowerCase() === (regProj.name || '').toLowerCase() ||
                        p.id === (regProj.id || '')
                    );
                    if (match) {
                        match.status = regProj.status || match.status;
                        match.description = regProj.description || match.description;
                        match.tags = regProj.tags || match.tags;
                    }
                }
            }
        }
    } catch (e) { /* ignore */ }

    res.json({ projects, scannedAt: new Date().toISOString() });
});

// ===== API: Mission Control state =====
app.get('/api/state', (req, res) => {
    const state = {};

    // SESSION.md
    state.session = readFileSafe(path.join(MC_STATE, 'SESSION.md'));

    // pulse.md
    state.pulse = readFileSafe(path.join(MC_STATE, 'pulse.md'));

    // focus.json
    try {
        const f = path.join(MC_STATE, 'focus.json');
        if (fs.existsSync(f)) state.focus = JSON.parse(fs.readFileSync(f, 'utf8'));
    } catch (e) { state.focus = null; }

    // .planning/STATE.md
    state.gsdState = readFileSafe(path.join(MC_PLANNING, 'STATE.md'));

    // .planning/ROADMAP.md
    state.roadmap = readFileSafe(path.join(MC_PLANNING, 'ROADMAP.md'));

    // Daily logs
    state.recentLogs = [];
    try {
        const logDir = path.join(MC_STATE, 'daily-log');
        if (fs.existsSync(logDir)) {
            const logs = fs.readdirSync(logDir).sort().reverse().slice(0, 5);
            for (const log of logs) {
                state.recentLogs.push({
                    date: log.replace('.md', ''),
                    content: fs.readFileSync(path.join(logDir, log), 'utf8')
                });
            }
        }
    } catch (e) { /* ignore */ }

    res.json(state);
});

// ===== API: Agents status =====
app.get('/api/agents', (req, res) => {
    const agents = [
        {
            id: 'claude-code',
            name: 'Claude Code',
            role: 'Primary Agent',
            icon: '◈',
            bootFile: 'CLAUDE.md',
            bootPath: path.join(MC_ROOT, 'CLAUDE.md'),
            available: fs.existsSync(path.join(MC_ROOT, 'CLAUDE.md')),
            features: ['Auto-loads CLAUDE.md', 'Full file system access', 'GSD slash commands'],
            bootCmd: 'claude --directory "G:\\My Drive\\Mission Control"'
        },
        {
            id: 'antigravity',
            name: 'Antigravity',
            role: 'IDE Agent',
            icon: '◎',
            bootFile: 'SKILL.md',
            bootPath: path.join(MC_SKILLS, 'antigravity', 'SKILL.md'),
            available: fs.existsSync(path.join(MC_SKILLS, 'antigravity', 'SKILL.md')),
            features: ['SKILL.md context loading', 'Workflow integration', 'Knowledge Items'],
            bootCmd: 'Set workspace → load skills/antigravity/SKILL.md'
        },
        {
            id: 'cursor',
            name: 'Cursor',
            role: 'IDE Agent',
            icon: '▸',
            bootFile: '.cursorrules',
            bootPath: path.join(MC_ROOT, '.cursorrules'),
            available: fs.existsSync(path.join(MC_ROOT, '.cursorrules')),
            features: ['.cursorrules auto-load', '@file references', 'Composer agent mode'],
            bootCmd: 'Open Mission Control folder in Cursor'
        }
    ];
    res.json({ agents });
});

// ===== Helpers =====
function detectProject(dirPath, name) {
    const project = {
        id: name.toLowerCase().replace(/\s+/g, '-'),
        name: name,
        path: dirPath,
        type: 'unknown',
        stack: [],
        status: 'active',
        hasSkill: false,
        description: '',
        tags: [],
        lastModified: null
    };

    try {
        const stat = fs.statSync(dirPath);
        project.lastModified = stat.mtime.toISOString();
    } catch (e) { /* ignore */ }

    const files = safeReaddir(dirPath);
    if (!files.length) return null; // skip empty

    // Detect by markers
    if (files.includes('package.json')) {
        project.stack.push('Node.js');
        try {
            const pkg = JSON.parse(fs.readFileSync(path.join(dirPath, 'package.json'), 'utf8'));
            project.description = pkg.description || '';
            if (pkg.dependencies) {
                if (pkg.dependencies.react || pkg.dependencies['react-dom']) project.stack.push('React');
                if (pkg.dependencies.next) project.stack.push('Next.js');
                if (pkg.dependencies.vue) project.stack.push('Vue');
                if (pkg.dependencies.express) project.stack.push('Express');
                if (pkg.dependencies.vite) project.stack.push('Vite');
                if (pkg.dependencies['@angular/core']) project.stack.push('Angular');
            }
            if (pkg.devDependencies) {
                if (pkg.devDependencies.vite) project.stack.push('Vite');
                if (pkg.devDependencies.typescript) project.stack.push('TypeScript');
            }
        } catch (e) { /* ignore */ }
        project.type = 'web';
    }
    if (files.includes('pubspec.yaml')) { project.stack.push('Flutter'); project.type = 'mobile'; }
    if (files.includes('requirements.txt') || files.includes('setup.py') || files.includes('pyproject.toml')) {
        project.stack.push('Python'); project.type = 'python';
    }
    if (files.includes('Cargo.toml')) { project.stack.push('Rust'); project.type = 'rust'; }
    if (files.includes('go.mod')) { project.stack.push('Go'); project.type = 'go'; }
    if (files.includes('.sln') || files.some(f => f.endsWith('.csproj'))) { project.stack.push('C#'); project.type = 'dotnet'; }
    if (files.includes('firebase.json')) project.stack.push('Firebase');
    if (files.includes('docker-compose.yml') || files.includes('Dockerfile')) project.stack.push('Docker');
    if (files.includes('.git')) project.tags.push('git');
    if (files.includes('CLAUDE.md')) project.tags.push('claude-code');
    if (files.includes('.cursorrules')) project.tags.push('cursor');

    // Dedupe stack
    project.stack = [...new Set(project.stack)];

    // Type icon
    const icons = { web: '🌐', mobile: '📱', python: '🐍', rust: '⚙️', go: '🔷', dotnet: '💎', unknown: '📂' };
    project.icon = icons[project.type] || '📂';

    return project;
}

function safeReaddir(dir) {
    try { return fs.readdirSync(dir); } catch (e) { return []; }
}

function readFileSafe(filePath) {
    try {
        if (fs.existsSync(filePath)) return fs.readFileSync(filePath, 'utf8');
    } catch (e) { /* ignore */ }
    return null;
}

function extractFirstSection(filePath) {
    try {
        const content = fs.readFileSync(filePath, 'utf8');
        const lines = content.split('\n');
        let summary = '';
        let foundHeader = false;
        for (const line of lines) {
            if (line.startsWith('## ') && foundHeader) break;
            if (line.startsWith('## ')) { foundHeader = true; continue; }
            if (foundHeader) summary += line + '\n';
            if (!foundHeader && line.startsWith('# ')) continue;
            if (!foundHeader && line.trim()) summary += line + '\n';
            if (summary.length > 200) break;
        }
        return summary.trim().slice(0, 200);
    } catch (e) { return ''; }
}

// Start
app.listen(PORT, () => {
    console.log(`\n  ◉ Mission Control Dashboard`);
    console.log(`  → http://localhost:${PORT}/dashboard.html`);
    console.log(`  → Scanning: ${DESKTOP}`);
    console.log(`  → State:    ${MC_ROOT}\n`);
});
