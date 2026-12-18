import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createPracticeSigner } from '../bitpont-practice.mjs';
import { withLocalServer } from './local-server.mjs';

export async function demo(post, log = console.log) {
  const wallet = createPracticeSigner();
  const requestId = randomUUID();
  const { executionId } = await post('/practice/start', {
    scenario: 'lost-response', wallet: wallet.address, requestId
  });
  const readiness = await post('/agent/trade/readiness', { executionId });
  assert.equal(readiness.state, 'ready');
  const ticket = await post('/agent/execution/prepare', { requestId });
  assert.equal(ticket.executionId, executionId);
  const { signed, hash } = await wallet.sign(ticket.sign);

  // Keep the original request ID, ticket and locally calculated hash before sending.
  log(`Prepared request ${requestId}`);
  log(`Expected hash    ${hash}`);
  await assert.rejects(
    post('/agent/execution/submit', { executionId, signed }),
    /Fixture acknowledgement lost/
  );
  log('Acknowledgement lost. Looking up the original request.');

  const lookup = await post('/agent/execution/lookup', { requestId });
  assert.equal(lookup.found, true);
  assert.equal(lookup.receipt.executionId, executionId);
  assert.equal(lookup.receipt.networkId, hash);
  assert.equal(lookup.receipt.state, 'submitted');
  log(`Recovered hash   ${lookup.receipt.networkId}`);

  // A submission is only an acknowledgement. Read the simulated outcome separately.
  const receipt = await post('/agent/trade/receipt', { executionId });
  assert.equal(receipt.executionId, executionId);
  assert.equal(receipt.transactionId, hash);
  assert.equal(receipt.outcome, 'finalized');
  log(`Outcome          ${receipt.outcome} (simulated)`);
  return receipt;
}

if (import.meta.main) await withLocalServer(demo);
