// Created: 15:42 09-Dec-2026
// Updated: 21:57 09-Dec-2026
// Updated: 12:36 29-Dec-2026
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import cors from 'cors';
import express from 'express';
import { createDatabase } from './db.mjs';
import { seedDatabase } from './seed.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

function getSettingsMap(db) {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const map = {};
  for (const row of rows) {
    map[row.key] = row.value;
  }
  return map;
}

function getBogotaDate() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function getCurrentJornada(db) {
  const baseDate = getBogotaDate();
  const row = db.prepare("SELECT value FROM settings WHERE key = 'jornada_override'").get();
  const override = row?.value?.trim();
  return override ? `${baseDate}-${override}` : baseDate;
}

function normalizeDoc(doc) {
  return String(doc || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

function shufflePermutation(length) {
  const indices = Array.from({ length }, (_, idx) => idx);
  for (let i = indices.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }
  return indices;
}

function generateVoucherCode(db) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 15; attempt += 1) {
    let part = '';
    for (let i = 0; i < 4; i += 1) {
      part += chars[crypto.randomInt(0, chars.length)];
    }
    const code = `AMZ-${part}-CAQ`;
    const exists = db
      .prepare('SELECT id FROM attempts WHERE voucher_code = ?')
      .get(code);
    if (!exists) return code;
  }
  return `AMZ-${crypto.randomBytes(3).toString('hex').toUpperCase()}-CAQ`;
}

function generateOrderCode(db) {
  const countRow = db.prepare('SELECT COUNT(*) as total FROM orders').get();
  const seq = (countRow?.total ?? 0) + 101;
  const suffix = crypto.randomInt(10, 99);
  return `PED-${seq}${suffix}`;
}

function buildPublicQuestion(questionRow, permutation, stepIndex, totalSteps, secondsLimit) {
  const rawOptions = JSON.parse(questionRow.options_json);
  const shuffledOptions = permutation.map((origIdx) => rawOptions[origIdx]);
  return {
    id: questionRow.id,
    step: stepIndex + 1,
    totalSteps,
    category: questionRow.category,
    categoryLabel:
      questionRow.category === 'caqueta'
        ? 'Cultura General del Caquetá'
        : 'Deporte y Fútbol Colombiano',
    prompt: questionRow.prompt,
    options: shuffledOptions,
    difficulty: questionRow.difficulty,
    secondsLimit,
  };
}

export function createApp({ dbPath } = {}) {
  const db = createDatabase(dbPath);
  seedDatabase(db);

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  const requireAdmin = (req, res, next) => {
    const provided = String(req.headers['x-admin-pin'] || '').trim();
    const expected =
      db.prepare("SELECT value FROM settings WHERE key = 'admin_pin'").get()?.value || '2026';
    if (!provided || provided !== expected) {
      return res.status(401).json({ error: 'PIN de administración inválido.' });
    }
    next();
  };

  // --- PUBLIC CONFIG & STATUS ---
  app.get('/api/config', (_req, res) => {
    const settings = getSettingsMap(db);
    const jornada = getCurrentJornada(db);
    const maxWinners = Math.max(1, Number.parseInt(settings.max_daily_winners || '10', 10) || 10);
    const winnersToday = db
      .prepare("SELECT COUNT(*) as total FROM attempts WHERE jornada = ? AND status = 'won'")
      .get(jornada).total;
    const attemptsToday = db
      .prepare('SELECT COUNT(*) as total FROM attempts WHERE jornada = ?')
      .get(jornada).total;
    const activeQuestions = db
      .prepare('SELECT category, COUNT(*) as total FROM questions WHERE active = 1 GROUP BY category')
      .all();

    res.json({
      restaurantName: settings.restaurant_name,
      city: settings.city,
      address: settings.address,
      phone: settings.phone,
      secondsPerQuestion: Number.parseInt(settings.seconds_per_question || '12', 10) || 12,
      questionsPerAttempt: Number.parseInt(settings.questions_per_attempt || '4', 10) || 4,
      strictAnticheat: settings.strict_anticheat !== '0',
      maxDailyWinners: maxWinners,
      winnersToday,
      remainingSpots: Math.max(0, maxWinners - winnersToday),
      attemptsToday,
      contestEnabled: settings.contest_enabled === '1',
      jornada,
      questionCounts: activeQuestions.reduce((acc, row) => {
        acc[row.category] = row.total;
        return acc;
      }, {}),
    });
  });

  app.get('/api/contest/status', (req, res) => {
    const jornada = getCurrentJornada(db);
    const deviceToken = String(req.query.deviceToken || '').trim();
    const doc = normalizeDoc(req.query.doc || '');

    let attempt = null;
    if (doc) {
      attempt = db
        .prepare('SELECT * FROM attempts WHERE jornada = ? AND participant_doc = ? ORDER BY created_at DESC LIMIT 1')
        .get(jornada, doc);
    }
    if (!attempt && deviceToken) {
      attempt = db
        .prepare('SELECT * FROM attempts WHERE jornada = ? AND device_token = ? ORDER BY created_at DESC LIMIT 1')
        .get(jornada, deviceToken);
    }

    if (!attempt) {
      return res.json({ participated: false, jornada });
    }

    const settings = getSettingsMap(db);
    const secondsLimit = Number.parseInt(settings.seconds_per_question || '12', 10) || 12;
    const qIds = JSON.parse(attempt.question_ids_json);
    const perms = JSON.parse(attempt.permutations_json);
    const awaitingNext = attempt.status === 'in_progress' && attempt.question_started_at === 0;

    let activeQuestion = null;
    if (attempt.status === 'in_progress' && attempt.question_started_at > 0) {
      const qId = qIds[attempt.current_index];
      const qRow = db.prepare('SELECT * FROM questions WHERE id = ?').get(qId);
      if (qRow) {
        const remaining = Math.max(
          1,
          Math.ceil(secondsLimit - (Date.now() - attempt.question_started_at) / 1000)
        );
        activeQuestion = buildPublicQuestion(
          qRow,
          perms[attempt.current_index],
          attempt.current_index,
          qIds.length,
          remaining
        );
      }
    }

    res.json({
      participated: true,
      jornada,
      attemptId: attempt.id,
      status: attempt.status,
      category: attempt.category || 'caqueta',
      disqualified: Boolean(attempt.cheat_reason),
      cheatReason: attempt.cheat_reason || null,
      totalElapsedMs: attempt.total_elapsed_ms || 0,
      completedSteps: attempt.current_index,
      totalSteps: qIds.length,
      awaitingNext,
      participantName: attempt.participant_name,
      mesa: attempt.mesa,
      voucherCode: attempt.voucher_code,
      redeemedAt: attempt.redeemed_at,
      completedAt: attempt.completed_at,
      activeQuestion,
    });
  });

  // --- CONTEST ENGINE ---
  app.post('/api/contest/start', (req, res) => {
    const settings = getSettingsMap(db);
    if (settings.contest_enabled !== '1') {
      return res.status(403).json({
        error: 'El reto de almuerzo gratis está pausado temporalmente en este momento.',
      });
    }

    const participantName = String(req.body?.participantName || '').trim();
    const participantDoc = normalizeDoc(req.body?.participantDoc || '');
    const deviceToken = String(req.body?.deviceToken || '').trim();
    const category = String(req.body?.category || '').trim();
    const mesa = String(req.body?.mesa || 'Sin mesa').trim().slice(0, 20);
    const origen = String(req.body?.origen || 'qr').trim().slice(0, 20);

    if (category !== 'caqueta' && category !== 'futbol') {
      return res.status(400).json({
        error: 'Elige una categoría válida para jugar: Cultura del Caquetá o Fútbol Colombiano.',
      });
    }
    if (participantName.length < 2) {
      return res.status(400).json({ error: 'Ingresa tu nombre completo para participar.' });
    }
    if (participantDoc.length < 5) {
      return res.status(400).json({
        error: 'Ingresa tu número de cédula o celular (mínimo 5 caracteres) para validar un intento por jornada.',
      });
    }
    if (deviceToken.length < 6) {
      return res.status(400).json({ error: 'Token de dispositivo inválido.' });
    }

    const jornada = getCurrentJornada(db);
    const maxWinners = Math.max(1, Number.parseInt(settings.max_daily_winners || '10', 10) || 10);
    const secondsLimit = Number.parseInt(settings.seconds_per_question || '12', 10) || 12;
    const questionsPerAttempt = Math.max(
      1,
      Number.parseInt(settings.questions_per_attempt || '4', 10) || 4
    );

    const existing = db
      .prepare(
        'SELECT id, status, voucher_code FROM attempts WHERE jornada = ? AND (participant_doc = ? OR device_token = ?) LIMIT 1'
      )
      .get(jornada, participantDoc, deviceToken);

    if (existing) {
      return res.status(409).json({
        error: 'Ya registraste tu participación en la jornada de hoy. Solo se permite un intento por persona y jornada.',
        existingStatus: existing.status,
        voucherCode: existing.voucher_code,
      });
    }

    const winnersToday = db
      .prepare("SELECT COUNT(*) as total FROM attempts WHERE jornada = ? AND status = 'won'")
      .get(jornada).total;

    if (winnersToday >= maxWinners) {
      return res.status(409).json({
        error: 'Los cupos de almuerzo gratis de hoy ya fueron entregados. ¡Te esperamos mañana o pide nuestro menú!',
      });
    }

    // Random draw of 4 distinct questions from the chosen category ONLY
    const chosen = db
      .prepare(
        'SELECT * FROM questions WHERE category = ? AND active = 1 ORDER BY times_shown ASC, RANDOM() LIMIT ?'
      )
      .all(category, questionsPerAttempt);

    if (chosen.length < questionsPerAttempt) {
      return res.status(503).json({
        error: `No hay suficientes preguntas activas en la categoría seleccionada (se requieren ${questionsPerAttempt}).`,
      });
    }

    const questionIds = chosen.map((q) => q.id);
    const permutations = chosen.map((q) => {
      const opts = JSON.parse(q.options_json);
      return shufflePermutation(opts.length);
    });

    const attemptId = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const nowMs = Date.now();

    db.prepare(`
      INSERT INTO attempts (
        id, jornada, participant_name, participant_doc, device_token, mesa, origen,
        category, question_ids_json, permutations_json, answers_json, current_index,
        question_started_at, total_elapsed_ms, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', 0, ?, 0, 'in_progress', ?)
    `).run(
      attemptId,
      jornada,
      participantName,
      participantDoc,
      deviceToken,
      mesa,
      origen,
      category,
      JSON.stringify(questionIds),
      JSON.stringify(permutations),
      nowMs,
      nowIso
    );

    res.status(201).json({
      attemptId,
      jornada,
      category,
      question: buildPublicQuestion(
        chosen[0],
        permutations[0],
        0,
        questionsPerAttempt,
        secondsLimit
      ),
    });
  });

  app.post('/api/contest/next', (req, res) => {
    const attemptId = String(req.body?.attemptId || '').trim();
    if (!attemptId) {
      return res.status(400).json({ error: 'Falta attemptId.' });
    }
    const attempt = db.prepare('SELECT * FROM attempts WHERE id = ?').get(attemptId);
    if (!attempt) {
      return res.status(404).json({ error: 'Intento no encontrado.' });
    }
    if (attempt.status !== 'in_progress') {
      return res.status(409).json({ error: 'Este intento ya finalizó.', status: attempt.status });
    }

    const settings = getSettingsMap(db);
    const secondsLimit = Number.parseInt(settings.seconds_per_question || '12', 10) || 12;
    const questionIds = JSON.parse(attempt.question_ids_json);
    const permutations = JSON.parse(attempt.permutations_json);
    const stepIndex = attempt.current_index;
    const qRow = db.prepare('SELECT * FROM questions WHERE id = ?').get(questionIds[stepIndex]);

    if (!qRow) {
      return res.status(500).json({ error: 'Pregunta no encontrada.' });
    }

    let startedAt = attempt.question_started_at;
    if (!startedAt || startedAt <= 0) {
      startedAt = Date.now();
      db.prepare('UPDATE attempts SET question_started_at = ? WHERE id = ?').run(
        startedAt,
        attemptId
      );
    }

    const remaining = Math.max(1, Math.ceil(secondsLimit - (Date.now() - startedAt) / 1000));
    res.json({
      question: buildPublicQuestion(
        qRow,
        permutations[stepIndex],
        stepIndex,
        questionIds.length,
        remaining
      ),
    });
  });

  app.post('/api/contest/violation', (req, res) => {
    const attemptId = String(req.body?.attemptId || '').trim();
    const reason = String(req.body?.reason || 'tab_switch').trim().slice(0, 60);
    if (!attemptId) {
      return res.status(400).json({ error: 'Falta attemptId.' });
    }

    const settings = getSettingsMap(db);
    if (settings.strict_anticheat === '0') {
      return res.json({ disqualified: false });
    }

    const attempt = db.prepare('SELECT * FROM attempts WHERE id = ?').get(attemptId);
    if (!attempt) {
      return res.status(404).json({ error: 'Intento no encontrado.' });
    }
    if (attempt.status !== 'in_progress') {
      return res.json({
        disqualified: Boolean(attempt.cheat_reason),
        reason: attempt.cheat_reason,
        status: attempt.status,
      });
    }

    // Only enforce active question lock when a question clock is running
    if (!attempt.question_started_at || attempt.question_started_at <= 0) {
      return res.json({ disqualified: false });
    }

    const nowIso = new Date().toISOString();
    const elapsedMs = Math.max(0, Date.now() - attempt.question_started_at);
    const newTotalElapsedMs = (attempt.total_elapsed_ms || 0) + elapsedMs;

    db.prepare(`
      UPDATE attempts
      SET status = 'lost', cheat_reason = ?, total_elapsed_ms = ?, completed_at = ?
      WHERE id = ?
    `).run(reason, newTotalElapsedMs, nowIso, attemptId);

    res.json({
      disqualified: true,
      reason,
      status: 'lost',
    });
  });

  app.post('/api/contest/answer', (req, res) => {
    const attemptId = String(req.body?.attemptId || '').trim();
    const selectedIndex = Number(req.body?.selectedIndex);

    if (!attemptId || !Number.isInteger(selectedIndex)) {
      return res.status(400).json({ error: 'Datos de respuesta incompletos.' });
    }

    const attempt = db.prepare('SELECT * FROM attempts WHERE id = ?').get(attemptId);
    if (!attempt) {
      return res.status(404).json({ error: 'Intento no encontrado.' });
    }
    if (attempt.status !== 'in_progress') {
      return res.status(409).json({
        error: 'Este intento ya finalizó.',
        status: attempt.status,
        cheatReason: attempt.cheat_reason || null,
        voucherCode: attempt.voucher_code,
      });
    }
    if (!attempt.question_started_at || attempt.question_started_at <= 0) {
      return res.status(409).json({ error: 'La siguiente pregunta aún no ha sido iniciada.' });
    }

    const settings = getSettingsMap(db);
    const secondsLimit = Number.parseInt(settings.seconds_per_question || '12', 10) || 12;
    const elapsedMs = Math.max(0, Date.now() - attempt.question_started_at);
    const elapsedSeconds = elapsedMs / 1000;
    const newTotalElapsedMs = (attempt.total_elapsed_ms || 0) + elapsedMs;

    const questionIds = JSON.parse(attempt.question_ids_json);
    const permutations = JSON.parse(attempt.permutations_json);
    const answers = JSON.parse(attempt.answers_json);

    const stepIndex = attempt.current_index;
    const currentQId = questionIds[stepIndex];
    const currentPerm = permutations[stepIndex];
    const qRow = db.prepare('SELECT * FROM questions WHERE id = ?').get(currentQId);

    if (!qRow) {
      return res.status(500).json({ error: 'Pregunta no encontrada en el banco.' });
    }

    const correctShuffledIndex = currentPerm.indexOf(qRow.correct_index);
    const timedOut = selectedIndex < 0 || elapsedSeconds > secondsLimit + 2;
    const isCorrect = !timedOut && selectedIndex === correctShuffledIndex;

    db.prepare('UPDATE questions SET times_shown = times_shown + 1 WHERE id = ?').run(qRow.id);
    if (isCorrect) {
      db.prepare('UPDATE questions SET times_correct = times_correct + 1 WHERE id = ?').run(qRow.id);
    }

    answers.push({
      questionId: qRow.id,
      category: qRow.category,
      selectedIndex,
      correctShuffledIndex,
      isCorrect,
      timedOut,
      elapsedSeconds: Number(elapsedSeconds.toFixed(1)),
    });

    const nowIso = new Date().toISOString();

    if (!isCorrect) {
      const nextStatus = timedOut ? 'expired' : 'lost';
      db.prepare(`
        UPDATE attempts
        SET answers_json = ?, status = ?, total_elapsed_ms = ?, completed_at = ?
        WHERE id = ?
      `).run(JSON.stringify(answers), nextStatus, newTotalElapsedMs, nowIso, attemptId);

      return res.json({
        correct: false,
        timedOut,
        status: nextStatus,
        correctOptionIndex: correctShuffledIndex,
        fact: qRow.fact,
      });
    }

    // Correct and still more questions left -> pause clock (question_started_at = 0) until user clicks Next
    if (stepIndex < questionIds.length - 1) {
      const nextStepIndex = stepIndex + 1;
      db.prepare(`
        UPDATE attempts
        SET answers_json = ?, current_index = ?, question_started_at = 0, total_elapsed_ms = ?
        WHERE id = ?
      `).run(JSON.stringify(answers), nextStepIndex, newTotalElapsedMs, attemptId);

      return res.json({
        correct: true,
        status: 'in_progress',
        fact: qRow.fact,
        completedSteps: nextStepIndex,
        totalSteps: questionIds.length,
      });
    }

    // Correct on final question -> Verify daily quota atomically and issue voucher
    const maxWinners = Math.max(1, Number.parseInt(settings.max_daily_winners || '10', 10) || 10);
    db.exec('BEGIN IMMEDIATE');
    try {
      const winnersToday = db
        .prepare("SELECT COUNT(*) as total FROM attempts WHERE jornada = ? AND status = 'won'")
        .get(attempt.jornada).total;

      if (winnersToday >= maxWinners) {
        db.prepare(`
          UPDATE attempts
          SET answers_json = ?, status = 'lost', total_elapsed_ms = ?, completed_at = ?
          WHERE id = ?
        `).run(JSON.stringify(answers), newTotalElapsedMs, nowIso, attemptId);
        db.exec('COMMIT');

        return res.json({
          correct: true,
          quotaExhausted: true,
          status: 'lost',
          fact: qRow.fact,
        });
      }

      const voucherCode = generateVoucherCode(db);
      db.prepare(`
        UPDATE attempts
        SET answers_json = ?, status = 'won', voucher_code = ?, total_elapsed_ms = ?, completed_at = ?
        WHERE id = ?
      `).run(JSON.stringify(answers), voucherCode, newTotalElapsedMs, nowIso, attemptId);
      db.exec('COMMIT');

      return res.json({
        correct: true,
        status: 'won',
        fact: qRow.fact,
        voucherCode,
        participantName: attempt.participant_name,
        mesa: attempt.mesa,
        category: attempt.category,
        totalElapsedMs: newTotalElapsedMs,
        completedAt: nowIso,
      });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  });

  // --- MENU & ORDERS ---
  app.get('/api/menu-hoy', (_req, res) => {
    const row = db.prepare("SELECT value FROM settings WHERE key = 'menu_hoy_json'").get();
    if (row?.value) {
      try {
        return res.json(JSON.parse(row.value));
      } catch {
        // fallback to file
      }
    }
    const filePath = path.join(ROOT_DIR, 'public', 'menu-hoy.json');
    if (fs.existsSync(filePath)) {
      return res.json(JSON.parse(fs.readFileSync(filePath, 'utf-8')));
    }
    return res.status(404).json({ error: 'Menú del día no configurado.' });
  });

  app.put('/api/admin/menu-hoy', requireAdmin, (req, res) => {
    const payload = req.body;
    if (!payload || typeof payload !== 'object' || typeof payload.sopa !== 'string') {
      return res.status(400).json({ error: 'Datos de menú del día inválidos.' });
    }
    const jsonText = JSON.stringify(payload);
    db.prepare(
      "INSERT INTO settings (key, value) VALUES ('menu_hoy_json', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
    ).run(jsonText);
    res.json({ ok: true });
  });

  app.get('/api/menu', (_req, res) => {
    const items = db
      .prepare('SELECT * FROM menu_items WHERE available = 1 ORDER BY sort_order ASC, id ASC')
      .all();
    res.json({ items });
  });

  app.post('/api/orders', (req, res) => {
    const mesa = String(req.body?.mesa || '').trim();
    const customerName = String(req.body?.customerName || '').trim();
    const customerPhone = String(req.body?.customerPhone || '').trim();
    const notes = String(req.body?.notes || '').trim();
    const requestedItems = Array.isArray(req.body?.items) ? req.body.items : [];

    if (!mesa) {
      return res.status(400).json({ error: 'Indica el número de mesa para llevar tu pedido.' });
    }
    if (customerName.length < 2) {
      return res.status(400).json({ error: 'Escribe tu nombre para identificar el pedido.' });
    }
    if (requestedItems.length === 0) {
      return res.status(400).json({ error: 'Agrega al menos un plato a tu pedido.' });
    }

    const validatedItems = [];
    let totalCop = 0;

    for (const entry of requestedItems) {
      const id = Number(entry?.id);
      const quantity = Number(entry?.quantity);
      if (!Number.isInteger(id) || !Number.isInteger(quantity) || quantity < 1 || quantity > 30) {
        return res.status(400).json({ error: 'Cantidad o producto inválido en el carrito.' });
      }
      const dish = db.prepare('SELECT * FROM menu_items WHERE id = ? AND available = 1').get(id);
      if (!dish) {
        return res.status(404).json({ error: `El plato #${id} no está disponible.` });
      }
      const subtotal = dish.price_cop * quantity;
      totalCop += subtotal;
      validatedItems.push({
        id: dish.id,
        name: dish.name,
        price_cop: dish.price_cop,
        quantity,
        subtotal,
        note: String(entry?.note || '').trim().slice(0, 120),
      });
    }

    const orderCode = generateOrderCode(db);
    const createdAt = new Date().toISOString();

    const result = db
      .prepare(`
        INSERT INTO orders (order_code, mesa, customer_name, customer_phone, notes, items_json, total_cop, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'recibido', ?)
      `)
      .run(
        orderCode,
        mesa.slice(0, 20),
        customerName.slice(0, 80),
        customerPhone.slice(0, 30),
        notes.slice(0, 250),
        JSON.stringify(validatedItems),
        totalCop,
        createdAt
      );

    res.status(201).json({
      id: Number(result.lastInsertRowid),
      orderCode,
      mesa,
      customerName,
      items: validatedItems,
      totalCop,
      status: 'recibido',
      createdAt,
    });
  });

  app.get('/api/orders/:orderCode', (req, res) => {
    const order = db
      .prepare('SELECT * FROM orders WHERE order_code = ?')
      .get(String(req.params.orderCode || '').trim().toUpperCase());
    if (!order) {
      return res.status(404).json({ error: 'Pedido no encontrado.' });
    }
    res.json({
      orderCode: order.order_code,
      mesa: order.mesa,
      customerName: order.customer_name,
      items: JSON.parse(order.items_json),
      totalCop: order.total_cop,
      status: order.status,
      createdAt: order.created_at,
    });
  });

  // --- ADMIN API ---
  app.post('/api/admin/auth', (req, res) => {
    const pin = String(req.body?.pin || '').trim();
    const expected =
      db.prepare("SELECT value FROM settings WHERE key = 'admin_pin'").get()?.value || '2026';
    if (pin !== expected) {
      return res.status(401).json({ error: 'PIN incorrecto.' });
    }
    res.json({ ok: true });
  });

  app.get('/api/admin/dashboard', requireAdmin, (_req, res) => {
    const jornada = getCurrentJornada(db);
    const settings = getSettingsMap(db);
    const attempts = db
      .prepare('SELECT * FROM attempts WHERE jornada = ? ORDER BY created_at DESC LIMIT 100')
      .all(jornada);
    const orders = db
      .prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 50')
      .all();

    const winners = attempts.filter((a) => a.status === 'won');
    const redeemedCount = winners.filter((a) => Boolean(a.redeemed_at)).length;

    const categoryStats = db
      .prepare(`
        SELECT category,
               COUNT(*) as total_questions,
               SUM(CASE WHEN active = 1 THEN 1 ELSE 0 END) as active_questions,
               SUM(times_shown) as total_shown,
               SUM(times_correct) as total_correct
        FROM questions
        GROUP BY category
      `)
      .all();

    res.json({
      jornada,
      settings: {
        restaurantName: settings.restaurant_name,
        city: settings.city,
        address: settings.address,
        phone: settings.phone,
        secondsPerQuestion: Number.parseInt(settings.seconds_per_question || '12', 10) || 12,
        maxDailyWinners: Number.parseInt(settings.max_daily_winners || '10', 10) || 10,
        contestEnabled: settings.contest_enabled === '1',
        strictAnticheat: settings.strict_anticheat !== '0',
      },
      kpis: {
        attemptsToday: attempts.length,
        winnersToday: winners.length,
        redeemedToday: redeemedCount,
        pendingRedemption: winners.length - redeemedCount,
        activeOrders: orders.filter((o) => o.status !== 'entregado').length,
      },
      categoryStats,
      attempts: attempts.map((a) => ({
        id: a.id,
        participantName: a.participant_name,
        participantDoc: a.participant_doc,
        mesa: a.mesa,
        origen: a.origen,
        category: a.category || 'caqueta',
        cheatReason: a.cheat_reason || null,
        totalElapsedMs: a.total_elapsed_ms || 0,
        status: a.status,
        voucherCode: a.voucher_code,
        createdAt: a.created_at,
        completedAt: a.completed_at,
        redeemedAt: a.redeemed_at,
      })),
    });
  });

  app.get('/api/admin/vouchers/:code', requireAdmin, (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const attempt = db
      .prepare("SELECT * FROM attempts WHERE voucher_code = ? AND status = 'won'")
      .get(code);
    if (!attempt) {
      return res.status(404).json({ error: 'Código de almuerzo gratis no encontrado.' });
    }
    res.json({
      voucherCode: attempt.voucher_code,
      participantName: attempt.participant_name,
      participantDoc: attempt.participant_doc,
      mesa: attempt.mesa,
      jornada: attempt.jornada,
      completedAt: attempt.completed_at,
      redeemedAt: attempt.redeemed_at,
      redeemedBy: attempt.redeemed_by,
    });
  });

  app.post('/api/admin/vouchers/:code/redeem', requireAdmin, (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const redeemedBy = String(req.body?.redeemedBy || 'Caja Amazon Food').trim().slice(0, 60);
    const attempt = db
      .prepare("SELECT * FROM attempts WHERE voucher_code = ? AND status = 'won'")
      .get(code);

    if (!attempt) {
      return res.status(404).json({ error: 'Código de almuerzo gratis no encontrado.' });
    }
    if (attempt.redeemed_at) {
      return res.status(409).json({
        error: `Este pase ya fue canjeado el ${attempt.redeemed_at}.`,
        redeemedAt: attempt.redeemed_at,
      });
    }

    const nowIso = new Date().toISOString();
    db.prepare('UPDATE attempts SET redeemed_at = ?, redeemed_by = ? WHERE id = ?').run(
      nowIso,
      redeemedBy,
      attempt.id
    );

    res.json({
      ok: true,
      voucherCode: code,
      participantName: attempt.participant_name,
      mesa: attempt.mesa,
      redeemedAt: nowIso,
      redeemedBy,
    });
  });

  // Questions CRUD
  app.get('/api/admin/questions', requireAdmin, (req, res) => {
    const category = String(req.query.category || '').trim();
    const rows =
      category === 'caqueta' || category === 'futbol'
        ? db
            .prepare('SELECT * FROM questions WHERE category = ? ORDER BY id DESC')
            .all(category)
        : db.prepare('SELECT * FROM questions ORDER BY category ASC, id DESC').all();

    res.json({
      questions: rows.map((q) => ({
        id: q.id,
        category: q.category,
        prompt: q.prompt,
        options: JSON.parse(q.options_json),
        correctIndex: q.correct_index,
        difficulty: q.difficulty,
        fact: q.fact,
        active: q.active === 1,
        timesShown: q.times_shown,
        timesCorrect: q.times_correct,
        createdAt: q.created_at,
      })),
    });
  });

  app.post('/api/admin/questions', requireAdmin, (req, res) => {
    const category = req.body?.category;
    const prompt = String(req.body?.prompt || '').trim();
    const options = Array.isArray(req.body?.options)
      ? req.body.options.map((o) => String(o || '').trim()).filter(Boolean)
      : [];
    const correctIndex = Number(req.body?.correctIndex);
    const difficulty = ['facil', 'media', 'dificil'].includes(req.body?.difficulty)
      ? req.body.difficulty
      : 'media';
    const fact = String(req.body?.fact || '').trim();

    if (category !== 'caqueta' && category !== 'futbol') {
      return res.status(400).json({ error: 'Categoría inválida (caqueta o futbol).' });
    }
    if (prompt.length < 8) {
      return res.status(400).json({ error: 'El enunciado es demasiado corto.' });
    }
    if (options.length !== 4) {
      return res.status(400).json({ error: 'Se requieren exactamente 4 opciones.' });
    }
    if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
      return res.status(400).json({ error: 'Índice de respuesta correcta inválido.' });
    }
    if (fact.length < 5) {
      return res.status(400).json({ error: 'Agrega un dato cultural o deportivo explicativo.' });
    }

    const nowIso = new Date().toISOString();
    const result = db
      .prepare(`
        INSERT INTO questions (category, prompt, options_json, correct_index, difficulty, fact, active, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 1, ?)
      `)
      .run(category, prompt, JSON.stringify(options), correctIndex, difficulty, fact, nowIso);

    res.status(201).json({ id: Number(result.lastInsertRowid) });
  });

  app.put('/api/admin/questions/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM questions WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Pregunta no encontrada.' });
    }

    const category =
      req.body?.category === 'caqueta' || req.body?.category === 'futbol'
        ? req.body.category
        : existing.category;
    const prompt = String(req.body?.prompt ?? existing.prompt).trim();
    const options = Array.isArray(req.body?.options)
      ? req.body.options.map((o) => String(o || '').trim()).filter(Boolean)
      : JSON.parse(existing.options_json);
    const correctIndex =
      req.body?.correctIndex !== undefined
        ? Number(req.body.correctIndex)
        : existing.correct_index;
    const difficulty = ['facil', 'media', 'dificil'].includes(req.body?.difficulty)
      ? req.body.difficulty
      : existing.difficulty;
    const fact = String(req.body?.fact ?? existing.fact).trim();
    const active =
      typeof req.body?.active === 'boolean' ? (req.body.active ? 1 : 0) : existing.active;

    if (options.length !== 4 || !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
      return res.status(400).json({ error: 'Opciones o índice correcto inválido.' });
    }

    db.prepare(`
      UPDATE questions
      SET category = ?, prompt = ?, options_json = ?, correct_index = ?, difficulty = ?, fact = ?, active = ?
      WHERE id = ?
    `).run(category, prompt, JSON.stringify(options), correctIndex, difficulty, fact, active, id);

    res.json({ ok: true });
  });

  app.delete('/api/admin/questions/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const result = db.prepare('DELETE FROM questions WHERE id = ?').run(id);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Pregunta no encontrada.' });
    }
    res.json({ ok: true });
  });

  // Orders management
  app.get('/api/admin/orders', requireAdmin, (_req, res) => {
    const rows = db.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 80').all();
    res.json({
      orders: rows.map((o) => ({
        id: o.id,
        orderCode: o.order_code,
        mesa: o.mesa,
        customerName: o.customer_name,
        customerPhone: o.customer_phone,
        notes: o.notes,
        items: JSON.parse(o.items_json),
        totalCop: o.total_cop,
        status: o.status,
        createdAt: o.created_at,
      })),
    });
  });

  app.patch('/api/admin/orders/:id/status', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const status = req.body?.status;
    if (!['recibido', 'en_cocina', 'listo', 'entregado'].includes(status)) {
      return res.status(400).json({ error: 'Estado de pedido inválido.' });
    }
    const result = db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Pedido no encontrado.' });
    }
    res.json({ ok: true, status });
  });

  // Settings & Jornada reset
  app.put('/api/admin/settings', requireAdmin, (req, res) => {
    const allowed = {
      restaurant_name: req.body?.restaurantName,
      city: req.body?.city,
      address: req.body?.address,
      phone: req.body?.phone,
      seconds_per_question: req.body?.secondsPerQuestion,
      max_daily_winners: req.body?.maxDailyWinners,
      contest_enabled:
        typeof req.body?.contestEnabled === 'boolean'
          ? req.body.contestEnabled
            ? '1'
            : '0'
          : undefined,
      strict_anticheat:
        typeof req.body?.strictAnticheat === 'boolean'
          ? req.body.strictAnticheat
            ? '1'
            : '0'
          : undefined,
    };

    const upsert = db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    );

    for (const [key, val] of Object.entries(allowed)) {
      if (val !== undefined && val !== null && String(val).trim() !== '') {
        upsert.run(key, String(val).trim());
      }
    }

    res.json({ ok: true });
  });

  app.post('/api/admin/reset-jornada', requireAdmin, (_req, res) => {
    const suffix = `R${Date.now().toString(36).slice(-4).toUpperCase()}`;
    db.prepare(
      "INSERT INTO settings (key, value) VALUES ('jornada_override', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
    ).run(suffix);
    res.json({ ok: true, jornada: getCurrentJornada(db) });
  });

  // Serve built frontend in production
  if (fs.existsSync(DIST_DIR)) {
    app.use(express.static(DIST_DIR));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api')) {
        return next();
      }
      const indexFile = path.join(DIST_DIR, 'index.html');
      if (fs.existsSync(indexFile)) {
        return res.sendFile(indexFile);
      }
      next();
    });
  }

  app.locals.db = db;
  return app;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number.parseInt(process.env.PORT || '3456', 10);
  const app = createApp();
  app.listen(port, () => {
    console.log(`Amazon Food API + App lista en http://localhost:${port}`);
  });
}
