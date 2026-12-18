const express = require('express');
const router = express.Router();
const { state, persist } = require('../state');

const financeiro = () => state.financeiro;

// As três listas de um mês. "saved" é o dinheiro guardado: sai do bolso no mês,
// mas não é gasto — por isso vive numa lista própria, e não dentro de expenses.
const LISTAS = ['incomes', 'expenses', 'saved'];

function getMonth(yearMonth) {
  if (!financeiro()[yearMonth]) {
    financeiro()[yearMonth] = { incomes: [], expenses: [], saved: [] };
  }
  // Mês criado antes do dinheiro guardado existir: ganha a lista agora.
  if (!Array.isArray(financeiro()[yearMonth].saved)) financeiro()[yearMonth].saved = [];
  return financeiro()[yearMonth];
}

function getFixed() {
  if (!financeiro()._fixed) financeiro()._fixed = [];
  return financeiro()._fixed;
}

function getFixedExpenses() {
  if (!financeiro()._fixedExpenses) financeiro()._fixedExpenses = [];
  return financeiro()._fixedExpenses;
}

function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function parseValue(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function addMonths(yearMonth, offset) {
  const [y, m] = yearMonth.split('-').map(Number);
  const d = new Date(y, m - 1 + offset, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

// ── Rendas Fixas ──────────────────────────────────────────────────────────────

router.get('/fixed', (_req, res) => res.json(getFixed()));

router.post('/fixed', async (req, res) => {
  const { description, value } = req.body;
  if (!description || !String(description).trim())
    return res.status(400).json({ error: 'Descrição é obrigatória' });
  const entry = { id: makeId(), description: String(description).trim(), value: parseValue(value), active: true };
  getFixed().push(entry);
  await persist('financeiro');
  res.json({ entry, fixed: getFixed() });
});

router.patch('/fixed/:id', async (req, res) => {
  const entry = getFixed().find((e) => e.id === req.params.id);
  if (!entry) return res.status(404).json({ error: 'Não encontrado' });
  const { description, value, active } = req.body;
  if (description !== undefined) entry.description = String(description).trim();
  if (value !== undefined) entry.value = parseValue(value);
  if (active !== undefined) entry.active = Boolean(active);
  await persist('financeiro');
  res.json({ entry, fixed: getFixed() });
});

router.delete('/fixed/:id', async (req, res) => {
  const before = getFixed().length;
  financeiro()._fixed = getFixed().filter((e) => e.id !== req.params.id);
  if (financeiro()._fixed.length === before)
    return res.status(404).json({ error: 'Não encontrado' });
  await persist('financeiro');
  res.json({ fixed: getFixed() });
});

// ── Gastos Fixos ──────────────────────────────────────────────────────────────

router.get('/fixed-expenses', (_req, res) => res.json(getFixedExpenses()));

router.post('/fixed-expenses', async (req, res) => {
  const { description, value } = req.body;
  if (!description || !String(description).trim())
    return res.status(400).json({ error: 'Descrição é obrigatória' });
  const entry = { id: makeId(), description: String(description).trim(), value: parseValue(value), active: true };
  getFixedExpenses().push(entry);
  await persist('financeiro');
  res.json({ entry, fixedExpenses: getFixedExpenses() });
});

router.patch('/fixed-expenses/:id', async (req, res) => {
  const entry = getFixedExpenses().find((e) => e.id === req.params.id);
  if (!entry) return res.status(404).json({ error: 'Não encontrado' });
  const { description, value, active } = req.body;
  if (description !== undefined) entry.description = String(description).trim();
  if (value !== undefined) entry.value = parseValue(value);
  if (active !== undefined) entry.active = Boolean(active);
  await persist('financeiro');
  res.json({ entry, fixedExpenses: getFixedExpenses() });
});

router.delete('/fixed-expenses/:id', async (req, res) => {
  const before = getFixedExpenses().length;
  financeiro()._fixedExpenses = getFixedExpenses().filter((e) => e.id !== req.params.id);
  if (financeiro()._fixedExpenses.length === before)
    return res.status(404).json({ error: 'Não encontrado' });
  await persist('financeiro');
  res.json({ fixedExpenses: getFixedExpenses() });
});

// ── Dinheiro guardado: histórico ───────────────────────────────────────────────

// Quanto foi guardado em cada mês, de todos os meses que existem.
// O guardado se acumula: é com isso que a tela sabe quanto tem na conta hoje.
// Fica antes de "/:yearMonth" só por organização — o caminho tem duas partes,
// então aquela rota não pegaria esta de todo jeito.
router.get('/resumo/guardado', (_req, res) => {
  const porMes = {};
  Object.keys(financeiro()).forEach((ym) => {
    if (!/^\d{4}-\d{2}$/.test(ym)) return; // pula _fixed e _fixedExpenses
    const mes = financeiro()[ym];
    if (!mes || Array.isArray(mes) || typeof mes !== 'object') return;
    const total = (mes.saved || [])
      .filter((e) => e.active !== false)
      .reduce((s, e) => s + (e.value || 0), 0);
    if (total) porMes[ym] = total;
  });
  res.json({ porMes });
});

// ── Lançamentos mensais ────────────────────────────────────────────────────────

router.get('/:yearMonth', (req, res) => {
  const mes = financeiro()[req.params.yearMonth];
  if (!mes) return res.json({ incomes: [], expenses: [], saved: [] });
  res.json({ incomes: mes.incomes || [], expenses: mes.expenses || [], saved: mes.saved || [] });
});

router.put('/:yearMonth', async (req, res) => {
  const { incomes, expenses, saved } = req.body;
  financeiro()[req.params.yearMonth] = {
    incomes: Array.isArray(incomes) ? incomes : [],
    expenses: Array.isArray(expenses) ? expenses : [],
    saved: Array.isArray(saved) ? saved : [],
  };
  await persist('financeiro');
  res.json({ message: 'Planilha salva', data: financeiro()[req.params.yearMonth] });
});

router.post('/:yearMonth/entry', async (req, res) => {
  const { type, description, value, parcelas, parcelaAtual } = req.body;
  // income = renda, expense = gasto, saved = dinheiro guardado.
  const LISTA_DO_TIPO = { income: 'incomes', expense: 'expenses', saved: 'saved' };
  const lista = LISTA_DO_TIPO[type];
  if (!lista)
    return res.status(400).json({ error: 'Tipo deve ser "income", "expense" ou "saved"' });
  if (!description || !description.trim())
    return res.status(400).json({ error: 'Descrição é obrigatória' });

  const totalParcelas = parseInt(parcelas) || 1;
  const parcelaAtualNum = parseInt(parcelaAtual) || 1;
  const desc = description.trim();
  const val = parseValue(value);
  const grupoId = totalParcelas > 1 ? makeId() : undefined;

  const month = getMonth(req.params.yearMonth);
  const entry = {
    id: makeId(),
    description: desc,
    value: val,
    active: true,
    ...(totalParcelas > 1 ? { parcelas: totalParcelas, parcelaAtual: parcelaAtualNum, grupoId } : {}),
  };
  month[lista].push(entry);

  if (totalParcelas > 1) {
    for (let i = parcelaAtualNum + 1; i <= totalParcelas; i++) {
      const futureYearMonth = addMonths(req.params.yearMonth, i - parcelaAtualNum);
      const futureMonth = getMonth(futureYearMonth);
      futureMonth[lista].push({
        id: makeId(),
        description: desc,
        value: val,
        active: true,
        parcelas: totalParcelas,
        parcelaAtual: i,
        grupoId,
      });
    }
  }

  await persist('financeiro');
  res.json({ message: 'Lançamento adicionado', entry, data: month });
});

router.patch('/:yearMonth/entry/:id', async (req, res) => {
  const { yearMonth, id } = req.params;
  const { description, value, active, parcelas, parcelaAtual, updateGroup } = req.body;
  const month = financeiro()[yearMonth];
  if (!month) return res.status(404).json({ error: 'Mês não encontrado' });

  const entry = LISTAS.flatMap((l) => month[l] || []).find((e) => e.id === id);
  if (!entry) return res.status(404).json({ error: 'Lançamento não encontrado' });

  if (description !== undefined) entry.description = String(description).trim();
  if (value !== undefined) entry.value = parseValue(value);
  if (active !== undefined) entry.active = Boolean(active);
  if (parcelas !== undefined) entry.parcelas = parseInt(parcelas) > 1 ? parseInt(parcelas) : undefined;
  if (parcelaAtual !== undefined) entry.parcelaAtual = parseInt(parcelaAtual) || 1;

  // Propaga descrição, valor e total de parcelas para todas as parcelas do mesmo grupo
  if (updateGroup && entry.grupoId) {
    const grupoId = entry.grupoId;
    const newTotal = parcelas !== undefined ? (parseInt(parcelas) > 1 ? parseInt(parcelas) : null) : null;

    Object.keys(financeiro()).forEach((ym) => {
      const monthData = financeiro()[ym];
      if (!monthData || typeof monthData !== 'object') return;

      LISTAS.forEach((list) => {
        if (!Array.isArray(monthData[list])) return;

        // Remove parcelas que ultrapassam o novo total (ex: 8/7, 9/7, 10/7)
        if (newTotal !== null) {
          monthData[list] = monthData[list].filter(
            (e) => !(e.grupoId === grupoId && e.id !== id && e.parcelaAtual > newTotal)
          );
        }

        // Atualiza as parcelas restantes
        monthData[list].forEach((e) => {
          if (e.grupoId === grupoId && e.id !== id) {
            if (description !== undefined) e.description = String(description).trim();
            if (value !== undefined) e.value = parseValue(value);
            if (newTotal !== null) e.parcelas = newTotal;
          }
        });
      });
    });
  }

  await persist('financeiro');
  res.json({ message: 'Lançamento atualizado', entry, data: month });
});

// DELETE /api/financeiro/:yearMonth/entry/:id
// Lançamento parcelado apaga o grupo inteiro, em todos os meses.
// Com ?apenasEste=1 apaga só a parcela daquele mês.
router.delete('/:yearMonth/entry/:id', async (req, res) => {
  const { yearMonth, id } = req.params;
  const month = financeiro()[yearMonth];
  if (!month) return res.status(404).json({ error: 'Mês não encontrado' });

  const entry = LISTAS.flatMap((l) => month[l] || []).find((e) => e.id === id);
  const grupoId = entry?.grupoId;
  const apenasEste = req.query.apenasEste === '1';

  let removed = 0;
  let meses = 0;

  if (grupoId && !apenasEste) {
    Object.keys(financeiro()).forEach((ym) => {
      const monthData = financeiro()[ym];
      // _fixed e _fixedExpenses são arrays, não meses — ficam de fora.
      if (!monthData || Array.isArray(monthData) || typeof monthData !== 'object') return;

      let removidosNoMes = 0;
      LISTAS.forEach((list) => {
        if (!Array.isArray(monthData[list])) return;
        const before = monthData[list].length;
        monthData[list] = monthData[list].filter((e) => e.grupoId !== grupoId);
        removidosNoMes += before - monthData[list].length;
      });
      if (removidosNoMes > 0) meses++;
      removed += removidosNoMes;
    });
  } else {
    const conta = () => LISTAS.reduce((s, l) => s + (month[l] || []).length, 0);
    const before = conta();
    LISTAS.forEach((l) => { month[l] = (month[l] || []).filter((e) => e.id !== id); });
    removed = before - conta();
    meses = removed > 0 ? 1 : 0;
  }

  await persist('financeiro');
  res.json({
    message: 'Lançamento removido',
    removed,
    meses,
    grupo: Boolean(grupoId) && !apenasEste,
    data: financeiro()[yearMonth] || { incomes: [], expenses: [], saved: [] },
  });
});

module.exports = router;
