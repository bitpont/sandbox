import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { createPracticeSigner, exercise } from '../bitpont-practice.mjs';
import { demo } from '../examples/lost-response.mjs';
import { withLocalServer } from '../examples/local-server.mjs';

test('all six scenarios over REST and MCP', exercise);

test('recovery sends one submission and only reads after the lost acknowledgement', () =>
  withLocalServer(async post => {
    const calls = [];
    const receipt = await demo((path, body) => {
      calls.push({ path, requestId: body.requestId });
      return post(path, body);
    }, () => {});
    assert.deepEqual(calls.map(call => call.path), [
      '/practice/start', '/agent/trade/readiness', '/agent/execution/prepare',
      '/agent/execution/submit', '/agent/execution/lookup', '/agent/trade/receipt'
    ]);
    assert.equal(calls[4].requestId, calls[0].requestId);
    assert.equal(receipt.fee.state, 'fixture-verified');
  })
);

test('a different transaction hash stops recovery before reading the outcome', () =>
  withLocalServer(async post => {
    const calls = [];
    await assert.rejects(demo(async (path, body) => {
      calls.push(path);
      const data = await post(path, body);
      if (path === '/agent/execution/lookup') data.receipt.networkId = 'different-hash';
      return data;
    }, () => {}), { code: 'ERR_ASSERTION' });
    assert.equal(calls.at(-1), '/agent/execution/lookup');
  })
);

test('reusing a request ID returns the same execution and rejects changed terms', () =>
  withLocalServer(async post => {
    const terms = { requestId: randomUUID(), scenario: 'swap', wallet: createPracticeSigner().address };
    const first = await post('/practice/start', terms);
    assert.deepEqual(await post('/practice/start', terms), first);
    await assert.rejects(post('/practice/start', { ...terms, scenario: 'partial-fill' }), /different terms/);
    const lookup = await post('/agent/execution/lookup', { requestId: randomUUID() });
    assert.deepEqual(lookup, { found: false, receipt: null });
  })
);

for (const [scenario, code] of [['expired-quote', 'EXPIRY'], ['insufficient-gas', 'GAS_RESERVE']]) {
  test(`${scenario} blocks preparation and leaves the receipt empty`, () =>
    withLocalServer(async post => {
      const requestId = randomUUID();
      const { executionId } = await post('/practice/start', {
        requestId, scenario, wallet: createPracticeSigner().address
      });
      const result = await post('/agent/trade/readiness', { executionId });
      assert.equal(result.state, 'blocked');
      assert.deepEqual(result.checks, [{ code, status: 'blocked' }]);
      await assert.rejects(post('/agent/execution/prepare', { requestId }), { message: scenario });
      const receipt = await post('/agent/trade/receipt', { executionId });
      assert.equal(receipt.outcome, 'awaiting-submission');
      assert.equal(receipt.transactionId, null);
    })
  );
}

for (const scenario of ['swap', 'partial-fill', 'bridge-refund']) {
  test(`${scenario} returns the expected settlement evidence`, () =>
    withLocalServer(async post => {
      const requestId = randomUUID();
      const wallet = createPracticeSigner();
      const { executionId } = await post('/practice/start', { scenario, wallet: wallet.address, requestId });
      const { sign } = await post('/agent/execution/prepare', { requestId });
      const { signed, hash } = await wallet.sign(sign);
      await post('/agent/execution/submit', { executionId, signed });
      const saved = await post('/agent/execution/prepare', { requestId });
      assert.equal(saved.sign, null);
      assert.equal(saved.networkId, hash);
      const receipt = await post('/agent/trade/receipt', { executionId });
      assert.equal(receipt.transactionId, hash);
      if (scenario === 'swap') {
        assert.equal(receipt.outcome, 'finalized');
        assert.equal(receipt.swap.actualOutput, '50000000000000000');
      } else if (scenario === 'partial-fill') {
        assert.equal(receipt.outcome, 'partial-fill');
        assert.deepEqual(receipt.fill, { filled: '1', remaining: '2', requested: '3' });
        assert.equal(receipt.swap, null);
      } else {
        assert.equal(receipt.outcome, 'refund-reported');
        assert.equal(receipt.delivery.verified, false);
        assert.equal(receipt.delivery.amount, null);
      }
    })
  );
}

test('the disposable signer rejects a different chain, sender, recipient or value', () =>
  withLocalServer(async post => {
    const wallet = createPracticeSigner();
    const requestId = randomUUID();
    await post('/practice/start', { requestId, scenario: 'swap', wallet: wallet.address });
    const { sign } = await post('/agent/execution/prepare', { requestId });
    for (const change of [{ chainId: 1 }, { from: 'other' }, { to: 'other' }, { value: '0x1' }]) {
      await assert.rejects(wallet.sign({ ...sign, ...change }), /local practice payload/);
    }
  })
);
