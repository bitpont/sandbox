const endpoint = 'https://www.bitpont.com/api/v1/agent/workflow/check';

// Only the validator receives these inputs. Never execute the proposed calls.
const scenarios = new Map([
  ['swap', {
    task: 'Review SOL to USDC on Solana',
    path: '/swap/sol/usdc/',
    calls: [
      { tool: 'findAssets', input: { q: 'USDC', chainId: 'solana:mainnet', limit: 3 } },
      { tool: 'solQuote', input: {
        inputMint: 'So11111111111111111111111111111111111111112',
        outputMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
        amount: '10000000', slippageBps: 50
      } }
    ]
  }],
  ['bridge', {
    task: 'Compare USDC routes from Ethereum to Base',
    path: '/bridge/ethereum/usdc/base/usdc/',
    calls: [
      { tool: 'bridgeQuote', input: {
        sourceChain: 'evm:1', from: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
        destinationChain: 'evm:8453', to: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
        amount: '100000000', slippageBps: 50
      } }
    ]
  }],
  ['base-gas', {
    task: 'Review a Base gas top-up from Arbitrum USDC',
    path: '/bridge/arbitrum/usdc/base/eth/',
    calls: [
      { tool: 'bridgeRouteSearch', input: {
        sourceNetwork: 'arbitrum', destinationNetwork: 'base', from: 'USDC', to: 'ETH', limit: 2
      } },
      { tool: 'bridgeQuote', input: {
        sourceChain: 'evm:42161', from: '0xaf88d065e77c8cc2239327c5edb3a432268e5831',
        destinationChain: 'evm:8453', to: '0x0000000000000000000000000000000000000000',
        amount: '25000000', slippageBps: 50
      } }
    ]
  }],
  ['discovery', {
    task: 'Find USDC markets on Base',
    path: '/swap/base/markets/',
    calls: [{ tool: 'findAssets', input: { q: 'USDC', chainId: 'evm:8453', limit: 3 } }]
  }],
  ['earn', {
    task: 'Inspect Aave V3 USDC lending on Base',
    path: '/earn/base/aave/usdc/',
    calls: [{ tool: 'earnOfferingSearch', input: { network: 'base', protocol: 'aave', asset: 'USDC', category: 'lend', limit: 3 } }]
  }],
  ['perps', {
    task: 'Review the GMX ETH perpetual on Arbitrum',
    path: '/perps/arbitrum/eth/',
    calls: [{ tool: 'derivativeMarketSearch', input: { network: 'arbitrum', venue: 'gmx', q: 'ETH', kind: 'perpetual', limit: 3 } }]
  }],
  ['liquidity', {
    task: 'Find USDC liquidity pairs on Base',
    path: '/liquidity/pairs/',
    calls: [{ tool: 'liquidityPairSearch', input: { network: 'base', q: 'USDC', limit: 3 } }]
  }],
  ['portfolio', {
    task: 'Review lending positions in Portfolio',
    path: '/portfolio/earn/',
    calls: [{ tool: 'earnCreditCoverage', input: { network: 'base', protocol: 'aave', intent: 'withdraw-lending' } }]
  }],
  ['treasury', {
    task: 'Explore Safe bulk payments on Ethereum',
    path: '/treasury/ethereum/bulk-payments/',
    calls: [{ tool: 'treasuryTools', input: { network: 'ethereum', task: 'payments', kind: 'safe' } }]
  }],
  ['operations', {
    task: 'Open the Base lending workflow',
    path: '/operations/#goal=lending&network=base',
    calls: [{ tool: 'operationOutcomes', input: { network: 'base', goal: 'lending' } }]
  }],
  ['options', {
    task: 'Explore ETH options on Derive',
    path: '/options/eth/',
    calls: [{ tool: 'options', input: { q: 'ETH', limit: 3 } }]
  }],
  ['hyperliquid', {
    task: 'Review the BTC perpetual on Hyperliquid',
    path: '/perps/hyperliquid/btc/',
    calls: [{ tool: 'derivativeMarketSearch', input: { venue: 'hyperliquid', q: 'BTC', kind: 'perpetual', limit: 3 } }]
  }],
  ['business', {
    task: 'Explore wallet integrations',
    path: '/business/wallets/',
    calls: [{ tool: 'businessIntegrations', input: {} }]
  }],
  ['referrals', {
    task: 'Review referral terms and wallet requirements',
    path: '/referrals/',
    calls: [{ tool: 'describeTool', input: { tool: 'referralIntent' } }]
  }]
]);

function scenarioFor(name) {
  const scenario = scenarios.get(name);
  if (!scenario) throw new Error('Unknown example. Run node examples/check.mjs --list.');
  return scenario;
}

function noIssues(issues) {
  return Array.isArray(issues) && issues.length === 0;
}

export async function check(scenario) {
  const { calls } = scenarioFor(scenario);
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ calls }),
    credentials: 'omit',
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(10000)
  });
  if (response.status !== 200) throw new Error('Workflow check failed (HTTP ' + response.status + ').');

  const result = await response.json();
  const { requestId, data } = result;
  if (typeof requestId !== 'string' || !requestId.trim() ||
      result.resource !== 'agent.checkWorkflow' || result.state !== 'available' ||
      result.error != null || result.stale || result.partial || result.isPartial ||
      result.degraded || result.expired || result.available === false ||
      ['stale', 'partial', 'degraded', 'expired', 'unavailable'].includes(result.freshness) ||
      data?.executed !== false || data.validation !== 'input-schema' ||
      data.valid !== true || !noIssues(data.issues) ||
      !Array.isArray(data.steps) || data.steps.length !== calls.length) {
    throw new Error('Expected a valid Bitpont workflow check with no execution.');
  }
  for (const [index, call] of calls.entries()) {
    const step = data.steps[index];
    if (step?.tool !== call.tool || step.valid !== true || !noIssues(step.issues) ||
        step.transport !== 'http' || step.publicAccess !== true ||
        !['optional', 'created-if-absent'].includes(step.workspaceMode)) {
      throw new Error('Check the current schema and access for ' + call.tool + '.');
    }
  }
  return calls.map(call => call.tool);
}

export async function run(args) {
  if (args.length === 1 && args[0] === '--list') {
    return Array.from(scenarios, ([name, { task }]) => name.padEnd(14) + task).join('\n');
  }
  if (args.length === 2 && args[0] === '--mcp') {
    const { calls } = scenarioFor(args[1]);
    return JSON.stringify({
      name: 'bitpont_callTool',
      arguments: { name: 'bitpont_checkWorkflow', arguments: { calls } }
    }, null, 2);
  }
  if (args.length !== 1) throw new Error('Usage: node examples/check.mjs --list | [--mcp] <example>');

  const [name] = args;
  const { task, path } = scenarioFor(name);
  const tools = await check(name);
  const url = new URL(path, 'https://www.bitpont.com');
  url.search = new URLSearchParams({
    utm_source: 'github', utm_medium: 'cli', utm_campaign: 'sandbox', utm_content: name
  });
  return [
    'Bitpont validated inputs for ' + tools.join(', ') + '. No proposed calls ran.',
    task, url.href
  ].join('\n');
}

if (import.meta.main) {
  try {
    console.log(await run(process.argv.slice(2)));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
