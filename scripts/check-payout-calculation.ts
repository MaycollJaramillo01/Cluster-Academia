import assert from 'node:assert/strict';

// AC-304: cálculo de liquidaciones con el modelo vigente de un docente por curso.
// Completa check-finance-regressions (envío, respuesta perdida y recuperación) y check-lms-cierre (contratos y saldo).
/* eslint-disable @typescript-eslint/no-require-imports */
async function main() {
  if (!process.env.LMS_TEST_SCHEMA) throw new Error('Usa npm run test:lms para aislar los datos');
  const { crm } = require('@/lib/crm/db') as typeof import('@/lib/crm/db');
  const sql = await crm();
  const { computePayouts, revokeSales } = await import('@/lib/valux/fulfill');
  const { periodYm, previousYm } = await import('@/lib/valux/money');
  // El reembolso ocurre hoy, es decir, en el mes siguiente al de la venta.
  const current = periodYm();
  const previous = previousYm(current);

  const teachers = ['pay-before', 'pay-after', 'pay-legacy', 'pay-late', 'pay-race'];
  for (const id of teachers) {
    await sql`INSERT INTO valux_people (id, name, email, role) VALUES (${id}, 'Docente', ${`${id}@example.test`}, 'profesor')`;
  }
  const sale = (id: string, seller: string, period: string, cents: number) => sql`
    INSERT INTO valux_sales (id, kind, seller_id, amount_cents, fee_cents, seller_cents, paypal_order_id, period_ym)
    VALUES (${id}, 'curso', ${seller}, ${cents}, 0, ${cents}, ${`order-${id}`}, ${period})`;
  const payout = async (seller: string, period: string) => {
    const [row] = await sql`SELECT id, amount_cents, carry_cents, status, detail, sale_ids FROM valux_payouts
      WHERE seller_id = ${seller} AND period_ym = ${period}`;
    return row && {
      id: String(row.id), amount: Number(row.amount_cents), carry: Number(row.carry_cents), status: String(row.status),
      detail: row.detail as string | null, sales: row.sale_ids ? [...row.sale_ids as string[]].sort() : null,
    };
  };
  const transfer = async (seller: string, period: string) => {
    const changed = await sql`UPDATE valux_payouts SET status = 'transferida', transferred_at = now()
      WHERE seller_id = ${seller} AND period_ym = ${period} AND status = 'pendiente' RETURNING id`;
    assert.equal(changed.length, 1);
  };

  // 1. Reembolso antes de calcular el mes: la venta nunca se pagó y no se descuenta después.
  await sale('before-kept', 'pay-before', previous, 1000);
  await sale('before-refunded', 'pay-before', previous, 400);
  await sale('before-current', 'pay-before', current, 2000);
  await computePayouts(previous);
  assert.equal((await payout('pay-before', previous))?.amount, 1400);
  assert.equal(await revokeSales(['before-refunded'], 'reembolso'), 1);
  await computePayouts(previous);
  const reduced = await payout('pay-before', previous);
  assert.deepEqual([reduced?.amount, reduced?.sales], [1000, ['before-kept']]);
  await transfer('pay-before', previous);
  await computePayouts(current);
  assert.equal((await payout('pay-before', current))?.amount, 2000);
  console.log('OK un reembolso anterior al cálculo no se descuenta otra vez');

  // 2. Reembolso después de calcular: la venta se pagó y se descuenta una vez, aunque el mes se recalcule.
  // Cubre también la liquidación calculada antes del reembolso y transferida después de él sin recalcular.
  await sale('after-kept', 'pay-after', previous, 1000);
  await sale('after-refunded', 'pay-after', previous, 400);
  await sale('after-current', 'pay-after', current, 2000);
  await computePayouts(previous);
  assert.equal(await revokeSales(['after-refunded'], 'reembolso'), 1);
  await transfer('pay-after', previous);
  for (let run = 0; run < 2; run += 1) {
    await computePayouts(current);
    const charged = await payout('pay-after', current);
    assert.equal(charged?.amount, 1600);
    assert.match(charged?.detail || '', /reembolsos -/);
  }
  console.log('OK un reembolso de una venta pagada se descuenta una sola vez');

  // 3. Las liquidaciones transferidas antes de guardar sus ventas conservan el descuento anterior.
  await sale('legacy-refunded', 'pay-legacy', previous, 400);
  await sale('legacy-current', 'pay-legacy', current, 2000);
  await sql`INSERT INTO valux_payouts (id, seller_id, period_ym, amount_cents, status, due_at)
    VALUES ('legacy-payout', 'pay-legacy', ${previous}, 400, 'transferida', now())`;
  assert.equal(await revokeSales(['legacy-refunded'], 'reembolso'), 1);
  await computePayouts(current);
  assert.equal((await payout('pay-legacy', current))?.amount, 1600);
  console.log('OK las liquidaciones anteriores a la columna no cambian de regla');

  // 4. Una liquidación en revisión o transferida no cambia con ventas tardías. Reembolsar una venta que no
  // entró tampoco genera un descuento. La venta tardía queda sin pagar: comportamiento vigente (N04, AC-303).
  await sale('late-first', 'pay-late', previous, 1000);
  await sale('late-current', 'pay-late', current, 2000);
  await computePayouts(previous);
  const closed = await payout('pay-late', previous);
  await sql`UPDATE valux_payouts SET status = 'en revisión' WHERE id = ${closed!.id}`;
  await sale('late-second', 'pay-late', previous, 700);
  await computePayouts(previous);
  assert.deepEqual(await payout('pay-late', previous), { ...closed, status: 'en revisión' });
  await sql`UPDATE valux_payouts SET status = 'transferida', transferred_at = now() WHERE id = ${closed!.id}`;
  await computePayouts(previous);
  assert.deepEqual(await payout('pay-late', previous), { ...closed, status: 'transferida' });
  assert.equal(await revokeSales(['late-second'], 'reembolso'), 1);
  await computePayouts(current);
  assert.equal((await payout('pay-late', current))?.amount, 2000);
  console.log('OK una liquidación cerrada conserva su importe y las ventas que pagó');

  // 5. Dos cálculos simultáneos dejan una liquidación y conservan su ID, que PayPal usa como referencia.
  await sale('race-a', 'pay-race', previous, 1000);
  await sale('race-b', 'pay-race', previous, 500);
  await Promise.all([computePayouts(previous), computePayouts(previous)]);
  const raced = await payout('pay-race', previous);
  assert.deepEqual([raced?.amount, raced?.status, raced?.sales], [1500, 'pendiente', ['race-a', 'race-b']]);
  await computePayouts(previous);
  assert.deepEqual(await payout('pay-race', previous), raced);
  assert.equal((await sql`SELECT 1 FROM valux_payouts WHERE seller_id = 'pay-race'`).length, 1);
  // Si se reembolsa todo, la liquidación abierta queda sin saldo y no puede transferirse.
  assert.equal(await revokeSales(['race-a'], 'reembolso'), 1);
  assert.equal(await revokeSales(['race-b'], 'reembolso'), 1);
  await computePayouts(previous);
  const empty = await payout('pay-race', previous);
  assert.deepEqual([empty?.id, empty?.amount, empty?.carry, empty?.status], [raced?.id, 0, 0, 'sin saldo']);
  console.log('OK cálculo simultáneo y repetido sin duplicados; sin ventas queda sin saldo');
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
