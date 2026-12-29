// Created: 15:48 09-Dec-2026
// Updated: 22:04 09-Dec-2026
import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../server/index.mjs';

async function startTestServer() {
  const app = createApp({ dbPath: ':memory:' });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address();
  return {
    app,
    server,
    baseUrl: `http://127.0.0.1:${addr.port}`,
  };
}

test('Config por defecto usa 4 preguntas por intento, 12s y anti-trampas activo', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const cfgRes = await fetch(`${baseUrl}/api/config`);
    assert.equal(cfgRes.status, 200);
    const cfg = await cfgRes.json();
    assert.equal(cfg.questionCounts.caqueta, 20);
    assert.equal(cfg.questionCounts.futbol, 20);
    assert.equal(cfg.questionsPerAttempt, 4);
    assert.equal(cfg.secondsPerQuestion, 12);
    assert.equal(cfg.strictAnticheat, true);

    const menuRes = await fetch(`${baseUrl}/api/menu`);
    const menu = await menuRes.json();
    assert.equal(menu.items.length, 12);
  } finally {
    server.close();
  }
});

test('Elegir 1 categoría (4 preguntas), anti-adelanto entre pasos, ganador y bloqueo diario', async () => {
  const { app, server, baseUrl } = await startTestServer();
  try {
    // Missing category must fail 400
    const badStart = await fetch(`${baseUrl}/api/contest/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        participantName: 'Juan Prueba',
        participantDoc: '1117555123',
        deviceToken: 'dev-token-001',
        mesa: '04',
        origen: 'qr',
      }),
    });
    assert.equal(badStart.status, 400);

    // Start choosing ONLY Caquetá
    const startRes = await fetch(`${baseUrl}/api/contest/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        participantName: 'Juan Prueba',
        participantDoc: '1117555123',
        deviceToken: 'dev-token-001',
        category: 'caqueta',
        mesa: '04',
        origen: 'qr',
      }),
    });
    assert.equal(startRes.status, 201);
    const startData = await startRes.json();
    assert.equal(startData.category, 'caqueta');
    assert.equal(startData.question.category, 'caqueta');
    assert.equal(startData.question.step, 1);
    assert.equal(startData.question.totalSteps, 4);
    assert.equal(startData.question.correctIndex, undefined);

    const attemptRow = app.locals.db
      .prepare('SELECT * FROM attempts WHERE id = ?')
      .get(startData.attemptId);
    const perms = JSON.parse(attemptRow.permutations_json);
    const qIds = JSON.parse(attemptRow.question_ids_json);
    assert.equal(qIds.length, 4);
    assert.equal(new Set(qIds).size, 4);

    // All 4 questions belong strictly to 'caqueta'
    const qRows = qIds.map((id) =>
      app.locals.db.prepare('SELECT * FROM questions WHERE id = ?').get(id)
    );
    assert.ok(qRows.every((q) => q.category === 'caqueta'));

    for (let step = 0; step < 4; step += 1) {
      const correctShuffled = perms[step].indexOf(qRows[step].correct_index);
      const ansRes = await fetch(`${baseUrl}/api/contest/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          attemptId: startData.attemptId,
          selectedIndex: correctShuffled,
        }),
      });
      assert.equal(ansRes.status, 200);
      const ansData = await ansRes.json();
      assert.equal(ansData.correct, true);

      if (step < 3) {
        assert.equal(ansData.status, 'in_progress');
        // Must NOT leak next question until /api/contest/next is called
        assert.equal(ansData.nextQuestion, undefined);

        const nextRes = await fetch(`${baseUrl}/api/contest/next`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ attemptId: startData.attemptId }),
        });
        assert.equal(nextRes.status, 200);
        const nextData = await nextRes.json();
        assert.equal(nextData.question.step, step + 2);
        assert.equal(nextData.question.category, 'caqueta');
      } else {
        assert.equal(ansData.status, 'won');
        assert.match(ansData.voucherCode, /^AMZ-[A-Z0-9]{4}-CAQ$/);

        // Redeem once -> 200, twice -> 409
        const redeem1 = await fetch(`${baseUrl}/api/admin/vouchers/${ansData.voucherCode}/redeem`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-admin-pin': '2026' },
          body: JSON.stringify({ redeemedBy: 'Caja Principal' }),
        });
        assert.equal(redeem1.status, 200);

        const redeem2 = await fetch(`${baseUrl}/api/admin/vouchers/${ansData.voucherCode}/redeem`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-admin-pin': '2026' },
          body: JSON.stringify({ redeemedBy: 'Caja Principal' }),
        });
        assert.equal(redeem2.status, 409);
      }
    }

    // Second attempt same doc -> 409
    const dupDocRes = await fetch(`${baseUrl}/api/contest/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        participantName: 'Otro',
        participantDoc: '1117555123',
        deviceToken: 'dev-token-999',
        category: 'futbol',
        mesa: '05',
        origen: 'nfc',
      }),
    });
    assert.equal(dupDocRes.status, 409);
  } finally {
    server.close();
  }
});

test('Categoría Fútbol (4 preguntas) y anulación inmediata por sistema Anti-Trampas', async () => {
  const { app, server, baseUrl } = await startTestServer();
  try {
    const startRes = await fetch(`${baseUrl}/api/contest/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        participantName: 'Carlos Fútbol',
        participantDoc: '80012345',
        deviceToken: 'dev-token-002',
        category: 'futbol',
        mesa: '02',
        origen: 'nfc',
      }),
    });
    assert.equal(startRes.status, 201);
    const startData = await startRes.json();
    assert.equal(startData.question.category, 'futbol');

    const attemptRow = app.locals.db
      .prepare('SELECT * FROM attempts WHERE id = ?')
      .get(startData.attemptId);
    const qIds = JSON.parse(attemptRow.question_ids_json);
    assert.equal(qIds.length, 4);
    for (const id of qIds) {
      const q = app.locals.db.prepare('SELECT category FROM questions WHERE id = ?').get(id);
      assert.equal(q.category, 'futbol');
    }

    // Trigger anti-cheat violation (tab_switch -> ChatGPT check)
    const violRes = await fetch(`${baseUrl}/api/contest/violation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        attemptId: startData.attemptId,
        reason: 'tab_switch',
      }),
    });
    assert.equal(violRes.status, 200);
    const violData = await violRes.json();
    assert.equal(violData.disqualified, true);
    assert.equal(violData.reason, 'tab_switch');

    // Trying to answer after violation must be rejected 409
    const postViolAnswer = await fetch(`${baseUrl}/api/contest/answer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        attemptId: startData.attemptId,
        selectedIndex: 0,
      }),
    });
    assert.equal(postViolAnswer.status, 409);

    // Status reflects disqualification
    const statusRes = await fetch(`${baseUrl}/api/contest/status?deviceToken=dev-token-002`);
    const statusData = await statusRes.json();
    assert.equal(statusData.disqualified, true);
    assert.equal(statusData.cheatReason, 'tab_switch');
  } finally {
    server.close();
  }
});

test('Menú del día: lectura pública, validación PIN y actualización admin persistente', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const pub1 = await fetch(`${baseUrl}/api/menu-hoy`);
    assert.equal(pub1.status, 200);
    const m1 = await pub1.json();
    assert.equal(m1.whatsapp, '3112882935');
    assert.equal(m1.precios.ejecutivo, 15000);

    // Without PIN -> 401
    const unauth = await fetch(`${baseUrl}/api/admin/menu-hoy`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...m1, sopa: 'Sancocho trifásico' }),
    });
    assert.equal(unauth.status, 401);

    // With PIN -> 200 and persists on GET
    const putOk = await fetch(`${baseUrl}/api/admin/menu-hoy`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-admin-pin': '2026' },
      body: JSON.stringify({ ...m1, sopa: 'Sancocho trifásico', isOpen: true }),
    });
    assert.equal(putOk.status, 200);

    const pub2 = await fetch(`${baseUrl}/api/menu-hoy`);
    const m2 = await pub2.json();
    assert.equal(m2.sopa, 'Sancocho trifásico');
  } finally {
    server.close();
  }
});
