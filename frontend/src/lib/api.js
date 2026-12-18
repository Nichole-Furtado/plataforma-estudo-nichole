import { getToken, removeToken } from '@/lib/auth';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

async function apiFetch(path, options = {}) {
  const token = getToken();
  const authHeader = token ? { Authorization: `Bearer ${token}` } : {};

  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...authHeader, ...options.headers },
    ...options,
  });

  // Sessão expirada ou inválida → volta para login
  if (res.status === 401) {
    removeToken();
    if (typeof window !== 'undefined') window.location.href = '/login';
    throw new Error('Sessão expirada');
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Erro desconhecido' }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

export async function fetchModules() {
  return apiFetch('/api/modules');
}

export async function fetchModule(moduleId) {
  return apiFetch(`/api/modules/${moduleId}`);
}

export async function fetchLesson(moduleId, lessonId) {
  return apiFetch(`/api/modules/${moduleId}/lessons/${lessonId}`);
}

export async function executeCode(code, language = 'python') {
  return apiFetch('/api/execute', {
    method: 'POST',
    body: JSON.stringify({ code, language }),
  });
}

export async function fetchProgress() {
  return apiFetch('/api/progress');
}

export async function saveProgress(lessonId, data) {
  return apiFetch(`/api/progress/${lessonId}`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

// ========== Tracker (Relatório Mensal) ==========

export async function fetchTracker(yearMonth) {
  return apiFetch(`/api/tracker/${yearMonth}`);
}

export async function saveTracker(yearMonth, data) {
  return apiFetch(`/api/tracker/${yearMonth}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function addTrackerSubject(yearMonth, name) {
  return apiFetch(`/api/tracker/${yearMonth}/subject`, {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
}

export async function removeTrackerSubject(yearMonth, name) {
  return apiFetch(`/api/tracker/${yearMonth}/subject/${encodeURIComponent(name)}`, {
    method: 'DELETE',
  });
}

export async function toggleTrackerDay(yearMonth, subject, day) {
  return apiFetch(`/api/tracker/${yearMonth}/toggle`, {
    method: 'PATCH',
    body: JSON.stringify({ subject, day }),
  });
}

// ========== Rendas Fixas ==========

export async function fetchRendasFixas() {
  return apiFetch('/api/financeiro/fixed');
}

export async function addRendaFixa(description, value) {
  return apiFetch('/api/financeiro/fixed', {
    method: 'POST',
    body: JSON.stringify({ description, value }),
  });
}

export async function updateRendaFixa(id, data) {
  return apiFetch(`/api/financeiro/fixed/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function removeRendaFixa(id) {
  return apiFetch(`/api/financeiro/fixed/${id}`, { method: 'DELETE' });
}

// ========== Gastos Fixos ==========

export async function fetchGastosFixos() {
  return apiFetch('/api/financeiro/fixed-expenses');
}

export async function addGastoFixo(description, value) {
  return apiFetch('/api/financeiro/fixed-expenses', {
    method: 'POST',
    body: JSON.stringify({ description, value }),
  });
}

export async function updateGastoFixo(id, data) {
  return apiFetch(`/api/financeiro/fixed-expenses/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function removeGastoFixo(id) {
  return apiFetch(`/api/financeiro/fixed-expenses/${id}`, { method: 'DELETE' });
}

// ========== Planilha Financeira ==========

export async function fetchFinanceiro(yearMonth) {
  return apiFetch(`/api/financeiro/${yearMonth}`);
}

export async function addFinanceiroEntry(yearMonth, type, description, value, extras = {}) {
  return apiFetch(`/api/financeiro/${yearMonth}/entry`, {
    method: 'POST',
    body: JSON.stringify({ type, description, value, ...extras }),
  });
}

export async function updateFinanceiroEntry(yearMonth, id, data) {
  return apiFetch(`/api/financeiro/${yearMonth}/entry/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

// Quanto foi guardado em cada mês ({ porMes: { '2026-12': 500, ... } }).
export async function fetchGuardadoHistorico() {
  return apiFetch('/api/financeiro/resumo/guardado');
}

// Parcelado remove o grupo inteiro; apenasEste=true remove só a parcela do mês.
export async function removeFinanceiroEntry(yearMonth, id, apenasEste = false) {
  const query = apenasEste ? '?apenasEste=1' : '';
  return apiFetch(`/api/financeiro/${yearMonth}/entry/${id}${query}`, {
    method: 'DELETE',
  });
}

// ========== Admin (CRUD Módulos/Lições) ==========

export async function createModule(data) {
  return apiFetch('/api/admin/modules', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function deleteModule(moduleId) {
  return apiFetch(`/api/admin/modules/${moduleId}`, {
    method: 'DELETE',
  });
}

export async function updateModule(moduleId, data) {
  return apiFetch(`/api/admin/modules/${moduleId}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function createLesson(moduleId, data) {
  return apiFetch(`/api/admin/modules/${moduleId}/lessons`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function deleteLesson(moduleId, lessonId) {
  return apiFetch(`/api/admin/modules/${moduleId}/lessons/${lessonId}`, {
    method: 'DELETE',
  });
}

export async function updateLesson(moduleId, lessonId, data) {
  return apiFetch(`/api/admin/modules/${moduleId}/lessons/${lessonId}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

// ========== Lembretes ==========

export async function fetchLembretes() {
  return apiFetch('/api/lembretes');
}

export async function addLembrete(text) {
  return apiFetch('/api/lembretes', { method: 'POST', body: JSON.stringify({ text }) });
}

export async function toggleLembrete(id, completed) {
  return apiFetch(`/api/lembretes/${id}`, { method: 'PATCH', body: JSON.stringify({ completed }) });
}

export async function removeLembrete(id) {
  return apiFetch(`/api/lembretes/${id}`, { method: 'DELETE' });
}

export async function limparConcluidos() {
  return apiFetch('/api/lembretes/concluidos/all', { method: 'DELETE' });
}

// ========== Checklist Semanal ==========

export async function fetchHabits() {
  return apiFetch('/api/checklist/habits');
}
export async function addHabit(name, type = 'boa', points = 1) {
  return apiFetch('/api/checklist/habits', {
    method: 'POST',
    body: JSON.stringify({ name, type, points }),
  });
}
// Aceita updateHabit(id, 'novo nome') ou updateHabit(id, { name, type, points }).
export async function updateHabit(id, data) {
  const body = typeof data === 'string' ? { name: data } : data;
  return apiFetch(`/api/checklist/habits/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
}
export async function removeHabit(id) {
  return apiFetch(`/api/checklist/habits/${id}`, { method: 'DELETE' });
}
// full=true traz { done: [], miss: [] }; sem ele vem só a lista de dias feitos.
export async function fetchWeek(weekKey, full = true) {
  return apiFetch(`/api/checklist/week/${weekKey}${full ? '?full=1' : ''}`);
}
// state: 'none' | 'done' | 'miss'
export async function setDayState(weekKey, habitId, day, state) {
  return apiFetch(`/api/checklist/week/${weekKey}/set`, {
    method: 'PATCH',
    body: JSON.stringify({ habitId, day, state }),
  });
}
export async function toggleDay(weekKey, habitId, day) {
  return apiFetch(`/api/checklist/week/${weekKey}/toggle`, {
    method: 'PATCH',
    body: JSON.stringify({ habitId, day }),
  });
}
export async function fetchChecklistSummary(from, months = 6) {
  return apiFetch(`/api/checklist/summary?from=${from}&months=${months}`);
}

// ========== Rotina do dia (24 horas) ==========

export async function fetchRoutine(month) {
  return apiFetch(`/api/checklist/routine?month=${month}`);
}
export async function addRoutineActivity(name) {
  return apiFetch('/api/checklist/routine/activities', {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
}
export async function updateRoutineActivity(id, name) {
  return apiFetch(`/api/checklist/routine/activities/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ name }),
  });
}
export async function removeRoutineActivity(id) {
  return apiFetch(`/api/checklist/routine/activities/${id}`, { method: 'DELETE' });
}
// date no formato YYYY-MM-DD; hours 0 remove o lançamento.
export async function setRoutineHours(date, activityId, hours) {
  return apiFetch(`/api/checklist/routine/day/${date}`, {
    method: 'PATCH',
    body: JSON.stringify({ activityId, hours }),
  });
}

// ========== Empreender (missões e níveis) ==========

export async function fetchEmpreender() {
  return apiFetch('/api/empreender');
}

// Etapas
export async function addEtapa(data) {
  return apiFetch('/api/empreender/etapa', { method: 'POST', body: JSON.stringify(data) });
}
// data: { nome?, descricao?, cor? }
export async function updateEtapa(id, data) {
  return apiFetch(`/api/empreender/etapa/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
}
export async function removeEtapa(id) {
  return apiFetch(`/api/empreender/etapa/${id}`, { method: 'DELETE' });
}
// direcao: 'cima' | 'baixo'
export async function moverEtapa(id, direcao) {
  return apiFetch(`/api/empreender/etapa/${id}/mover`, {
    method: 'PATCH',
    body: JSON.stringify({ direcao }),
  });
}

// Níveis — nome e a partir de quantos pontos cada um começa
export async function addNivel(data) {
  return apiFetch('/api/empreender/nivel', { method: 'POST', body: JSON.stringify(data) });
}
export async function updateNivel(id, data) {
  return apiFetch(`/api/empreender/nivel/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
}
export async function removeNivel(id) {
  return apiFetch(`/api/empreender/nivel/${id}`, { method: 'DELETE' });
}

// Missões — data aceita também { prazo: 'YYYY-MM-DD' } ou '' para limpar
export async function addMissao(etapaId, data) {
  return apiFetch(`/api/empreender/etapa/${etapaId}/missao`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}
// data: { titulo?, descricao?, pontos?, done?, nota?, etapaId? }
export async function updateMissao(id, data) {
  return apiFetch(`/api/empreender/missao/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
}
export async function removeMissao(id) {
  return apiFetch(`/api/empreender/missao/${id}`, { method: 'DELETE' });
}

// Devolve as etapas e missões de fábrica que tiverem sido apagadas,
// sem mexer no que você criou nem no progresso.
export async function restaurarTrilha() {
  return apiFetch('/api/empreender/restaurar', { method: 'POST' });
}

// ========== Busca por Palavras-chave ==========

export async function searchByKeyword(q) {
  return apiFetch(`/api/search?q=${encodeURIComponent(q)}`);
}

export { API_BASE };
