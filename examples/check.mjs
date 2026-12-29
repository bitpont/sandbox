const endpoint = 'https://www.bitpont.com/api/v1/agent/workflow/check';

// These are proposed inputs for schema validation. Never execute the inner tools.
function plan(scenario) {
  switch (scenario) {
    case 'swap':
      return [
        { tool: 'findAssets', input: { q: 'USDC', chainId: 'solana:mainnet', limit: 3 } },
        { tool: 'solQuote', input: {
          inputMint: 'So11111111111111111111111111111111111111112',
          outputMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
          amount: '10000000', slippageBps: 50
        } }
      ];
    case 'bridge':
      return [
        { tool: 'bridgeQuote', input: {
          sourceChain: 'evm:1', from: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
          destinationChain: 'evm:8453', to: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
          amount: '100000000', slippageBps: 50
        } }
      ];
    case 'base-gas':
      return [
        { tool: 'bridgeRouteSearch', input: {
          sourceNetwork: 'arbitrum', destinationNetwork: 'base', from: 'USDC', to: 'ETH', limit: 2
        } },
        { tool: 'bridgeQuote', input: {
          sourceChain: 'evm:42161', from: '0xaf88d065e77c8cc2239327c5edb3a432268e5831',
          destinationChain: 'evm:8453', to: '0x0000000000000000000000000000000000000000',
          amount: '25000000', slippageBps: 50
        } }
      ];
    default:
      throw new Error('Choose swap, bridge or base-gas.');
  }
}

function noIssues(issues) {
  return Array.isArray(issues) && issues.length === 0;
}

export async function check(scenario) {
  const calls = plan(scenario);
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

if (import.meta.main) {
  try {
    if (process.argv.length !== 3) throw new Error('Usage: node examples/check.mjs swap|bridge|base-gas');
    const tools = await check(process.argv[2]);
    console.log('Bitpont validated inputs for ' + tools.join(', ') + '. No quote or transaction requested.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
