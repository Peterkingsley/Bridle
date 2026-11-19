import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { Pool } from 'pg';
import { parseMoney, type JournalPosting } from '@bridle/domain';
import { createOrderReader } from '../src/db/orders.js';
import { createHomeReader } from '../src/db/home.js';

const connectionString = process.env.BRIDLE_TEST_DATABASE_URL;

test('PostgreSQL enforces quote ownership, order transitions and immutable balanced postings', {
  skip: !connectionString && 'Set BRIDLE_TEST_DATABASE_URL to a migrated disposable Bridle database.',
}, async () => {
  const pool = new Pool({ connectionString });
  const db = await pool.connect();
  const rejectWrite = async (query: () => Promise<unknown>, code = '23514') => {
    await db.query('SAVEPOINT invalid_write');
    try {
      await assert.rejects(query, { code });
    } finally {
      await db.query('ROLLBACK TO SAVEPOINT invalid_write');
      await db.query('RELEASE SAVEPOINT invalid_write');
    }
  };
  const fiat = { id: 'test:NGN:' + randomUUID(), scale: 2 };
  const token = { id: 'test:USDT:' + randomUUID(), scale: 6 };
  const quoteId = randomUUID();
  const orderId = randomUUID();
  const correlationId = randomUUID();
  const entryId = randomUUID();
  const owner = 'test:' + randomUUID();
  try {
    await db.query('BEGIN');
    const environment = (await db.query<{ environment: string }>('SELECT environment FROM bridle.environment_binding')).rows[0]?.environment;
    assert.ok(environment === 'mock' || environment === 'sandbox');
    await db.query('INSERT INTO bridle.monetary_units VALUES ($1, $2, $3), ($1, $4, $5)', [
      environment, fiat.id, fiat.scale, token.id, token.scale,
    ]);

    const quote = (net: string) => db.query(
      `INSERT INTO bridle.quote_snapshots
        (environment, id, version, user_id, side, correlation_id, fee_schedule_version,
          principal, gross_proceeds, fees, spread, net_proceeds, expires_at)
        VALUES ($1,$2,1,$3,'sell',$4,'test-v1',$5,$6,$7,$8,$9,clock_timestamp() + interval '5 minutes')`,
      [environment, quoteId, owner, correlationId, parseMoney(token, '100'), parseMoney(fiat, '105000'),
        JSON.stringify([parseMoney(fiat, '100')]), parseMoney(fiat, '50'), parseMoney(fiat, net)],
    );
    await rejectWrite(() => quote('104851'));
    await quote('104850');

    const createOrder = (userId: string, status: string, id = orderId) => db.query(
      `INSERT INTO bridle.orders (environment,id,user_id,side,correlation_id,quote_id,quote_version,cause,status)
        VALUES ($1,$2,$3,'sell',$4,$5,1,'test:start',$6)`,
      [environment, id, userId, correlationId, quoteId, status],
    );
    await rejectWrite(() => createOrder('other', 'draft'), '23503');
    await rejectWrite(() => createOrder(owner, 'completed'));
    await createOrder(owner, 'draft');
    const home=createHomeReader(db);
    assert.equal((await home.forOwner(environment,owner)).state,'empty');
    assert.equal((await home.forOwner(environment,owner)).summary.volume,'$0.00');
    await rejectWrite(() => createOrder(owner, 'draft', randomUUID()), '23505');
    const transition = (status: string, expectedRevision: number) => db.query(
      'UPDATE bridle.orders SET status=$1,revision=revision+1,cause=$2 WHERE environment=$3 AND id=$4 AND revision=$5',
      [status, 'test:' + status, environment, orderId, expectedRevision],
    );
    await rejectWrite(() => transition('awaiting_fiat', 0));
    await rejectWrite(() => transition('completed', 0));
    for (const [i, status] of ['awaiting_crypto', 'crypto_confirmed', 'converting', 'fiat_payout', 'completed'].entries()) {
      assert.equal((await transition(status, i)).rowCount, 1);
    }
    assert.equal((await transition('under_review', 0)).rowCount, 0);
    const audit = await db.query('SELECT status, correlation_id FROM bridle.order_audit WHERE order_id=$1 ORDER BY revision', [orderId]);
    assert.deepEqual(audit.rows.map(row => row.status), ['draft', 'awaiting_crypto', 'crypto_confirmed', 'converting', 'fiat_payout', 'completed']);
    assert.ok(audit.rows.every(row => row.correlation_id === correlationId));

    const orders = createOrderReader(db);
    assert.equal(await orders.findForOwner(environment, 'other', orderId), null);
    const status = await orders.findForOwner(environment, owner, orderId);
    assert.equal(status?.status, 'completed');
    assert.equal(status?.revision, 5);
    assert.ok(status?.updatedAt.endsWith('Z'));
    const totals=await home.forOwner(environment,owner);
    assert.equal(totals.state,'unavailable');assert.equal(totals.summary.volume,null);assert.equal(totals.summary.experience,null);
    assert.equal((await home.forOwner(environment,'other-owner')).state,'empty');
    assert.equal((await home.forOwner(environment==='mock'?'sandbox':'mock',owner)).state,'empty');

    const debit = { accountId: 'cash', direction: 'debit', amount: parseMoney(fiat, '104850') } as const;
    const credit = { ...debit, accountId: 'payout', direction: 'credit' } as const;
    const post = (postings: readonly JournalPosting[], options: { kind?: string; reverses?: string; conversionId?: string } = {}) => db.query(
      `INSERT INTO bridle.journal_entries (environment,id,order_id,correlation_id,kind,postings,reverses_entry_id,conversion_id)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [environment, options.kind ? randomUUID() : entryId, orderId, correlationId, options.kind ?? 'settlement',
        JSON.stringify(postings), options.reverses, options.conversionId],
    );
    await rejectWrite(() => post([debit, { ...credit, amount: parseMoney(fiat, '1') }]));
    await rejectWrite(() => post([debit, { ...credit, amount: parseMoney(token, '104850') }]));
    await rejectWrite(() => post([debit, { ...credit, amount: { ...credit.amount, unit: { ...fiat, scale: 3 } } }]));
    await post([debit, credit]);
    await rejectWrite(() => db.query('UPDATE bridle.journal_entries SET postings=$1 WHERE id=$2', ['[]', entryId]));
    await rejectWrite(() => db.query('DELETE FROM bridle.journal_entries WHERE id=$1', [entryId]));
    await rejectWrite(() => post([debit, credit], { kind: 'compensation', reverses: entryId }));
    const reversed = [{ ...debit, direction: 'credit' }, { ...credit, direction: 'debit' }] as const;
    await post(reversed, { kind: 'compensation', reverses: entryId });
    await rejectWrite(() => post(reversed, { kind: 'compensation', reverses: entryId }), '23505');
    const tokenDebit = { ...debit, accountId: 'custody', amount: parseMoney(token, '100') };
    const tokenCredit = { ...credit, accountId: 'clearing', amount: tokenDebit.amount };
    await post([debit, credit, tokenDebit, tokenCredit], { kind: 'conversion', conversionId: randomUUID() });
  } finally {
    try {
      await db.query('ROLLBACK');
    } finally {
      db.release();
      await pool.end();
    }
  }
});
