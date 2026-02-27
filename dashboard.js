// ===== GLOBALS =====
let allProjects = [];
let allAgents = [];
let stateData = {};

// ===== CLOCK =====
function updateClock() {
    const now = new Date();
    document.getElementById('liveClock').textContent =
        now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
}
setInterval(updateClock, 1000);
updateClock();

// ===== INIT =====
async function init() {
    await Promise.all([loadProjects(), loadAgents(), loadState()]);
    document.getElementById('pageSubtitle').textContent = `${allProjects.length} projects detected · Last scan: ${new Date().toLocaleTimeString()}`;
}
init();

document.getElementById('refreshBtn').addEventListener('click', () => {
    document.getElementById('refreshBtn').classList.add('spinning');
    init().then(() => setTimeout(() => document.getElementById('refreshBtn').classList.remove('spinning'), 500));
});

// ===== LOAD PROJECTS =====
async function loadProjects() {
    try {
        const res = await fetch('/api/projects');
        const data = await res.json();
        allProjects = data.projects || [];
        renderProjectNav();
        renderPulse();
        updateStats();
    } catch (e) { console.error('Projects error:', e); }
}

function renderProjectNav() {
    const nav = document.getElementById('projectNav');
    const label = nav.querySelector('.nav-label');
    nav.innerHTML = '';
    nav.appendChild(label);
    document.getElementById('projectCount').textContent = allProjects.length;

    allProjects.sort((a, b) => (b.hasSkill ? 1 : 0) - (a.hasSkill ? 1 : 0) || a.name.localeCompare(b.name));

    for (const proj of allProjects) {
        const a = document.createElement('a');
        a.href = '#';
        a.className = 'nav-item';
        a.dataset.view = 'project';
        a.dataset.projectId = proj.id;
        a.innerHTML = `
      <span class="nav-icon">${proj.icon}</span>
      <span class="nav-text">${proj.name}</span>
      ${proj.hasSkill ? '<span class="nav-status active-dot" title="Has skill module"></span>' : ''}
    `;
        a.addEventListener('click', (e) => {
            e.preventDefault();
            showProjectDetail(proj);
            setActiveNav(a);
        });
        nav.appendChild(a);
    }
}

function renderPulse() {
    const container = document.getElementById('pulseContent');
    container.innerHTML = '';
    for (const proj of allProjects.slice(0, 8)) {
        const card = document.createElement('div');
        card.className = 'project-card';
        card.innerHTML = `
      <div class="project-status-dot ${proj.status === 'active' ? 'active' : 'paused'}"></div>
      <div class="project-info">
        <div class="project-name">${proj.name}</div>
        <div class="project-next">${proj.stack.join(' · ') || 'No stack detected'}</div>
      </div>
      ${proj.hasSkill ? '<div class="project-priority skill">SKILL</div>' : '<div class="project-priority bare">NO SKILL</div>'}
    `;
        card.style.cursor = 'pointer';
        card.addEventListener('click', () => showProjectDetail(proj));
        container.appendChild(card);
    }
}

// ===== LOAD AGENTS =====
async function loadAgents() {
    try {
        const res = await fetch('/api/agents');
        const data = await res.json();
        allAgents = data.agents || [];
        renderAgents('agentsList');
        renderAgents('agentsFullList', true);
    } catch (e) { console.error('Agents error:', e); }
}

function renderAgents(containerId, full = false) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';

    for (const agent of allAgents) {
        const card = document.createElement('div');
        card.className = 'agent-card';
        card.innerHTML = `
      <div class="agent-header">
        <div class="agent-icon ${agent.id}">${agent.icon}</div>
        <div class="agent-info">
          <div class="agent-name">${agent.name}</div>
          <div class="agent-role">${agent.role}</div>
        </div>
        <div class="agent-status ${agent.available ? 'online' : 'offline'}">
          <span class="pulse-dot"></span> ${agent.available ? 'Ready' : 'Not configured'}
        </div>
      </div>
      <div class="agent-details">
        <div class="agent-detail">
          <span class="detail-label">Boot</span>
          <span class="detail-value mono">${agent.bootFile}</span>
        </div>
        ${full ? `
        <div class="agent-detail">
          <span class="detail-label">Command</span>
          <span class="detail-value mono">${agent.bootCmd}</span>
        </div>
        ` : ''}
      </div>
      <div class="agent-subagents">
        ${agent.features.map(f => `
          <div class="subagent">
            <span class="subagent-dot ${agent.available ? 'running' : 'idle'}"></span>
            <span class="subagent-name">${f}</span>
          </div>
        `).join('')}
      </div>
    `;
        container.appendChild(card);
    }
}

// ===== LOAD STATE =====
async function loadState() {
    try {
        const res = await fetch('/api/state');
        stateData = await res.json();
        renderSession();
        renderRoadmap();
        renderSessionFull();
    } catch (e) { console.error('State error:', e); }
}

function renderSession() {
    const container = document.getElementById('sessionContent');
    if (!stateData.session) {
        container.innerHTML = '<div class="dim">No SESSION.md found</div>';
        return;
    }
    const lines = stateData.session.split('\n').filter(l => l.trim()).slice(0, 8);
    container.innerHTML = lines.map(line => {
        if (line.startsWith('#')) return `<div class="session-heading">${line.replace(/^#+\s*/, '')}</div>`;
        if (line.startsWith('- ')) return `<div class="session-item"><span class="session-icon">→</span><span>${line.slice(2)}</span></div>`;
        return `<div class="session-text">${line}</div>`;
    }).join('');
}

function renderSessionFull() {
    const container = document.getElementById('sessionFullContent');
    if (!container) return;
    let html = '';
    if (stateData.session) {
        html += `<h3>SESSION.md</h3><pre>${escapeHtml(stateData.session)}</pre>`;
    }
    if (stateData.recentLogs && stateData.recentLogs.length) {
        html += '<h3>Recent Daily Logs</h3>';
        for (const log of stateData.recentLogs) {
            html += `<h4>${log.date}</h4><pre>${escapeHtml(log.content)}</pre>`;
        }
    }
    container.innerHTML = html || '<div class="dim">No session data</div>';
}

function renderRoadmap() {
    const container = document.getElementById('roadmapContent');
    if (!container) return;
    if (stateData.roadmap) {
        container.innerHTML = `<pre>${escapeHtml(stateData.roadmap)}</pre>`;
    } else if (stateData.gsdState) {
        container.innerHTML = `<pre>${escapeHtml(stateData.gsdState)}</pre>`;
    } else {
        container.innerHTML = '<div class="dim">No GSD data found</div>';
    }
}

// ===== UPDATE STATS =====
function updateStats() {
    const total = allProjects.length;
    const withSkills = allProjects.filter(p => p.hasSkill).length;
    const agentCount = allAgents.filter(a => a.available).length;

    document.getElementById('statProjects').textContent = total;
    document.getElementById('statSkills').textContent = withSkills;
    document.getElementById('statAgents').textContent = `${agentCount}/3`;

    // GSD progress from state
    let gsdPct = '—';
    if (stateData.gsdState) {
        const match = stateData.gsdState.match(/Progress:\s*\[([█░]+)\]\s*(\d+)%/);
        if (match) gsdPct = match[2] + '%';
    }
    document.getElementById('statGSD').textContent = gsdPct;

    // Bars
    animate(document.getElementById('barProjects'), '100%', 'var(--accent-blue)');
    animate(document.getElementById('barSkills'), `${total ? (withSkills / total * 100) : 0}%`);
    animate(document.getElementById('barAgents'), `${(agentCount / 3) * 100}%`);
    animate(document.getElementById('barGSD'), gsdPct !== '—' ? gsdPct : '0%');
}

function animate(el, width, bg) {
    if (!el) return;
    el.style.width = '0';
    if (bg) el.style.background = bg;
    setTimeout(() => { el.style.width = width; }, 200);
}

// ===== PROJECT DETAIL =====
function showProjectDetail(proj) {
    document.getElementById('projDetailName').textContent = proj.name;
    document.getElementById('projDetailType').textContent = proj.type.toUpperCase();
    document.getElementById('projDetailPath').textContent = proj.path;
    document.getElementById('projDetailStatus').textContent = proj.status;
    document.getElementById('projDetailModified').textContent = proj.lastModified ? new Date(proj.lastModified).toLocaleString() : '—';
    document.getElementById('projDetailDesc').textContent = proj.description || 'No description';

    const stackEl = document.getElementById('projDetailStack');
    stackEl.innerHTML = proj.stack.length
        ? proj.stack.map(s => `<span class="tag">${s}</span>`).join('')
        : '<span class="dim">No stack detected</span>';

    const tagsEl = document.getElementById('projDetailTags');
    tagsEl.innerHTML = proj.tags.length
        ? proj.tags.map(t => `<span class="tag tag-dim">${t}</span>`).join('')
        : '<span class="dim">No tags</span>';

    const skillSection = document.getElementById('projSkillSection');
    if (proj.hasSkill) {
        skillSection.style.display = 'block';
        document.getElementById('projDetailSkill').textContent = proj.skillSummary || 'Skill module available';
    } else {
        skillSection.style.display = 'none';
    }

    switchView('project');
    document.getElementById('pageTitle').textContent = proj.name;
    document.getElementById('pageSubtitle').textContent = proj.stack.join(' · ') || proj.type;
}

// ===== NAVIGATION =====
function switchView(viewId) {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    const target = document.getElementById(`view-${viewId}`);
    if (target) target.classList.add('active');
}

function setActiveNav(el) {
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    el.classList.add('active');
}

document.querySelectorAll('.nav-item[data-view]').forEach(item => {
    item.addEventListener('click', (e) => {
        if (item.dataset.view === 'project') return; // handled separately
        e.preventDefault();
        setActiveNav(item);
        const view = item.dataset.view;
        switchView(view);

        const titles = {
            dashboard: ['Dashboard', `${allProjects.length} projects detected`],
            agents: ['Agents', 'All AI coding assistants'],
            session: ['Session History', 'SESSION.md & daily logs'],
            roadmap: ['GSD Roadmap', 'Phase-based project planning']
        };
        if (titles[view]) {
            document.getElementById('pageTitle').textContent = titles[view][0];
            document.getElementById('pageSubtitle').textContent = titles[view][1];
        }
    });
});

// ===== HELPERS =====
function escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
