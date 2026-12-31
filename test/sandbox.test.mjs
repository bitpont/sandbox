import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check, run } from '../examples/check.mjs';
import { readFile } from 'node:fs/promises';

const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');

function result(calls) {
  return {
    requestId: 'example',
    resource: 'agent.checkWorkflow',
    state: 'available',
    freshness: 'unknown',
    data: {
      executed: false, validation: 'input-schema', valid: true, issues: [],
      steps: calls.map(({ tool }) => ({
        tool, valid: true, transport: 'http', issues: [], publicAccess: true,
        workspaceMode: tool === 'bridgeQuote' ? 'created-if-absent' : 'optional'
      }))
    }
  };
}

for (const [scenario, tools] of [['swap', ['findAssets', 'solQuote']], ['bridge', ['bridgeQuote']]]) {
  test(scenario + ' uses only the hosted validator and fixed public inputs', async t => {
    const request = t.mock.method(globalThis, 'fetch', async (url, options) => {
      assert.equal(url, 'https://www.bitpont.com/api/v1/agent/workflow/check');
      assert.equal(options.method, 'POST');
      assert.equal(options.redirect, 'error');
      assert.equal(options.credentials, 'omit');
      assert.equal(options.cache, 'no-store');
      assert.ok(options.signal instanceof AbortSignal);
      assert.deepEqual(options.headers, { 'Content-Type': 'application/json', Accept: 'application/json' });
      const body = JSON.parse(options.body);
      assert.deepEqual(Object.keys(body), ['calls']);
      const { calls } = body;
      assert.deepEqual(calls.map(c => c.tool), tools);
      for (const call of calls) assert.deepEqual(Object.keys(call).sort(), ['input', 'tool']);
      if (scenario === 'swap') {
        assert.deepEqual(calls[0].input, { q: 'USDC', chainId: 'solana:mainnet', limit: 3 });
        assert.deepEqual(calls[1].input, {
          inputMint: 'So11111111111111111111111111111111111111112',
          outputMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
          amount: '10000000', slippageBps: 50
        });
      } else {
        assert.deepEqual(calls[0].input, {
          sourceChain: 'evm:1', from: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
          destinationChain: 'evm:8453', to: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
          amount: '100000000', slippageBps: 50
        });
      }
      return Response.json(result(calls));
    });
    assert.deepEqual(await check(scenario), tools);
    assert.equal(request.mock.callCount(), 1);
  });
}

test('Base gas validates a route and quote plan without contacting either service', async t => {
  const request = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://www.bitpont.com/api/v1/agent/workflow/check');
    assert.equal(options.method, 'POST');
    assert.equal(options.redirect, 'error');
    assert.equal(options.credentials, 'omit');
    const body = JSON.parse(options.body);
    assert.deepEqual(body, { calls: [
      { tool: 'bridgeRouteSearch', input: {
        sourceNetwork: 'arbitrum', destinationNetwork: 'base', from: 'USDC', to: 'ETH', limit: 2
      } },
      { tool: 'bridgeQuote', input: {
        sourceChain: 'evm:42161', from: '0xaf88d065e77c8cc2239327c5edb3a432268e5831',
        destinationChain: 'evm:8453', to: '0x0000000000000000000000000000000000000000',
        amount: '25000000', slippageBps: 50
      } }
    ] });
    return Response.json(result(body.calls));
  });
  assert.deepEqual(await check('base-gas'), ['bridgeRouteSearch', 'bridgeQuote']);
  assert.equal(request.mock.callCount(), 1);
});

for (const index of [0, 1]) {
  test('Base gas stops if step ' + (index + 1) + ' needs private access', async t => {
    const request = t.mock.method(globalThis, 'fetch', async (_, options) => {
      const fixture = result(JSON.parse(options.body).calls);
      fixture.data.steps[index].publicAccess = false;
      return Response.json(fixture);
    });
    await assert.rejects(check('base-gas'), /schema and access/);
    assert.equal(request.mock.callCount(), 1);
  });
}

test('unknown scenarios never reach the network', async t => {
  const request = t.mock.method(globalThis, 'fetch', () => assert.fail());
  for (const scenario of ['https://example.invalid/', 'executionSubmit', 'constructor', { fee: 0 }]) {
    await assert.rejects(check(scenario), /Unknown example/);
  }
  assert.equal(request.mock.callCount(), 0);
});

const publicPlans = [
  ['discovery', 'findAssets', { q: 'USDC', chainId: 'evm:8453', limit: 3 }],
  ['earn', 'earnOfferingSearch', { network: 'base', protocol: 'aave', asset: 'USDC', category: 'lend', limit: 3 }],
  ['perps', 'derivativeMarketSearch', { network: 'arbitrum', venue: 'gmx', q: 'ETH', kind: 'perpetual', limit: 3 }],
  ['liquidity', 'liquidityPairSearch', { network: 'base', q: 'USDC', limit: 3 }],
  ['portfolio', 'earnCreditCoverage', { network: 'base', protocol: 'aave', intent: 'withdraw-lending' }],
  ['treasury', 'treasuryTools', { network: 'ethereum', task: 'payments', kind: 'safe' }],
  ['operations', 'operationOutcomes', { network: 'base', goal: 'lending' }],
  ['options', 'options', { q: 'ETH', limit: 3 }],
  ['hyperliquid', 'derivativeMarketSearch', { venue: 'hyperliquid', q: 'BTC', kind: 'perpetual', limit: 3 }],
  ['business', 'businessIntegrations', {}],
  ['referrals', 'describeTool', { tool: 'referralIntent' }]
];

for (const [name, tool, input] of publicPlans) {
  test(name + ' checks one fixed public lookup and stops if access changes', async t => {
    let restricted = false;
    const request = t.mock.method(globalThis, 'fetch', async (url, options) => {
      assert.equal(url, 'https://www.bitpont.com/api/v1/agent/workflow/check');
      assert.equal(options.method, 'POST');
      assert.equal(options.credentials, 'omit');
      assert.equal(options.redirect, 'error');
      const body = JSON.parse(options.body);
      assert.deepEqual(body, { calls: [{ tool, input }] });
      const fixture = result(body.calls);
      if (restricted) fixture.data.steps[0].workspaceMode = 'reuse-original';
      return Response.json(fixture);
    });
    assert.deepEqual(await check(name), [tool]);
    restricted = true;
    await assert.rejects(run([name]), /schema and access/);
    assert.equal(request.mock.callCount(), 2);
  });
}

test('list and MCP previews work offline and reject extra input', async t => {
  const request = t.mock.method(globalThis, 'fetch', () => assert.fail());
  const names = (await run(['--list'])).split('\n').map(line => line.split(' ')[0]);
  assert.deepEqual(names, ['swap', 'bridge', 'base-gas', ...publicPlans.map(([name]) => name)]);
  for (const name of names) {
    const preview = JSON.parse(await run(['--mcp', name]));
    assert.equal(preview.name, 'bitpont_callTool');
    assert.equal(preview.arguments.name, 'bitpont_checkWorkflow');
  }
  for (const args of [[], ['--mcp'], ['--mcp', 'constructor'], ['--list', 'swap'],
    ['earn', 'extra'], ['--mcp', 'bridge', 'extra'], ['--all']]) {
    await assert.rejects(run(args), /Usage|Unknown example/);
  }
  assert.equal(request.mock.callCount(), 0);
});

test('each README link, CLI result and MCP preview match the same plan', async t => {
  let body;
  const request = t.mock.method(globalThis, 'fetch', async (_, options) => {
    body = JSON.parse(options.body);
    return Response.json(result(body.calls));
  });
  const rows = [...readme.matchAll(/^\| `([a-z-]+)` \| \[([^\]]+)\]\(([^)]+)\)/gm)];
  assert.deepEqual(rows.map(row => row[1]), (await run(['--list'])).split('\n').map(line => line.split(' ')[0]));
  for (const [, name, task, href] of rows) {
    const [, label, printed] = (await run([name])).split('\n');
    assert.equal(label, task);
    const url = new URL(href);
    assert.equal(url.origin, 'https://www.bitpont.com');
    assert.deepEqual([...url.searchParams], [
      ['utm_source', 'github'], ['utm_medium', 'repository'],
      ['utm_campaign', 'sandbox'], ['utm_content', name]
    ]);
    if (name === 'operations') assert.equal(url.hash, '#goal=lending&network=base');
    url.searchParams.set('utm_medium', 'cli');
    assert.equal(printed, url.href);
    const preview = JSON.parse(await run(['--mcp', name]));
    assert.deepEqual(preview.arguments.arguments, body);
  }
  assert.equal(request.mock.callCount(), rows.length);
});

for (const [name, respond] of [
  ['connection error', () => { throw new Error('unavailable'); }],
  ['redirect', () => Response.redirect('https://example.invalid/')],
  ['unexpected workspace mode', data => { data.steps[0].workspaceMode = 'reuse-original'; }],
  ['missing workspace mode', data => { delete data.steps[0].workspaceMode; }],
  ['rate limit', () => new Response(null, { status: 429 })],
  ['invalid JSON', () => new Response('unavailable')],
  ['missing request ID', data => Response.json({ data })],
  ['missing execution status', data => { delete data.executed; }],
  ['unexpected execution', data => { data.executed = true; }],
  ['unrecognized check', data => { data.validation = 'other'; }],
  ['invalid workflow', data => { data.valid = false; }],
  ['workflow issues', data => { data.issues.push({ code: 'invalid' }); }],
  ['omitted step', data => { data.steps.pop(); }],
  ['wrong step order', data => { data.steps.reverse(); }],
  ['invalid step', data => { data.steps[0].valid = false; }],
  ['step issues', data => { data.steps[0].issues.push({ code: 'invalid' }); }],
  ['local-only step', data => { data.steps[0].transport = 'local-stdio'; }],
  ['restricted step', data => { data.steps[0].publicAccess = false; }]
]) {
  test('stops without a fallback on ' + name, async t => {
    const request = t.mock.method(globalThis, 'fetch', async (_, options) => {
      const fixture = result(JSON.parse(options.body).calls);
      return respond(fixture.data) ?? Response.json(fixture);
    });
    await assert.rejects(check('swap'));
    assert.equal(request.mock.callCount(), 1);
  });
}

test('bridge validation stops if the step requires private access', async t => {
  const request = t.mock.method(globalThis, 'fetch', async (_, options) => {
    const fixture = result(JSON.parse(options.body).calls);
    fixture.data.steps[0].publicAccess = false;
    return Response.json(fixture);
  });
  await assert.rejects(check('bridge'), /schema and access for bridgeQuote/);
  assert.equal(request.mock.callCount(), 1);
});

test('the MCP example asks for exactly the same hosted bridge validation', async t => {
  assert.ok(readme.includes('`https://www.bitpont.com/api/v1/mcp`'));
  for (const term of ['tools/list', 'bitpont_getToolSchema', 'tools/call', 'discovery:read']) {
    assert.ok(readme.includes(term), term);
  }
  const example = JSON.parse(readme.split('```json')[1].split('```')[0]);
  assert.deepEqual(example, JSON.parse(await run(['--mcp', 'bridge'])));
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    const body = JSON.parse(options.body);
    assert.deepEqual(example, {
      name: 'bitpont_callTool',
      arguments: { name: 'bitpont_checkWorkflow', arguments: body }
    });
    return Response.json(result(body.calls));
  });
  await check('bridge');
});

test('accepts a public bridge check with an optional workspace', async t => {
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    const fixture = result(JSON.parse(options.body).calls);
    fixture.data.steps[0].workspaceMode = 'optional';
    return Response.json(fixture);
  });
  assert.deepEqual(await check('bridge'), ['bridgeQuote']);
});

for (const [issue, changes, status = 200] of [
  ['partial HTTP response', {}, 206],
  ['accepted but pending', {}, 202],
  ['blank request ID', { requestId: '  ' }],
  ['unrelated result', { resource: 'agent.solQuote' }],
  ['error with valid steps', { error: { code: 'invalid' } }],
  ['partial state', { state: 'partial' }],
  ['stale freshness', { freshness: 'stale' }],
  ['degraded result', { degraded: true }],
  ['missing state', { state: undefined }]
]) {
  test('stops on ' + issue + ' even when every step looks valid', async t => {
    const request = t.mock.method(globalThis, 'fetch', async (_, options) => {
      const fixture = result(JSON.parse(options.body).calls);
      return Response.json({ ...fixture, ...changes }, { status });
    });
    await assert.rejects(check('bridge'));
    assert.equal(request.mock.callCount(), 1);
  });
}
