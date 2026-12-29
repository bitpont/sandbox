# Bitpont Sandbox

Check a proposed Solana swap, USDC bridge or Base gas top-up using [Bitpont's hosted workflow validator](https://www.bitpont.com/help/ai-agents/validate-agent-workflows/). The validator checks input fields and access requirements without running the proposed calls. You need no wallet, API key or funds. These examples generate no trading fees.

## Run the checks

Use the `main` branch with Node.js 24.2 or newer and an internet connection. No package installation is required. The [v0.1.0 release](https://github.com/bitpont/sandbox/releases/tag/v0.1.0) contains the older local practice server. See [migration guidance](#moving-from-version-010).

```sh
git clone https://github.com/bitpont/sandbox.git
cd sandbox
node examples/check.mjs swap
node examples/check.mjs bridge
node examples/check.mjs base-gas
```

Each command sends one fixed example to `https://www.bitpont.com/api/v1/agent/workflow/check`. The client requires a complete HTTP 200 response for `agent.checkWorkflow` with state `available`. It rejects redirects, stale results and steps that require an existing workspace. It never contacts a liquidity provider.

| Example | Proposed calls | What to check |
| --- | --- | --- |
| `swap` | `findAssets`, then `solQuote` | The input is 10,000,000 lamports (0.01 SOL). Keep the SOL and USDC mints in order. |
| `bridge` | `bridgeQuote` | The input is 100,000,000 base units (100 USDC). Ethereum and Base have different USDC contracts. |
| `base-gas` | `bridgeRouteSearch`, then `bridgeQuote` | The proposed input is 25 USDC on Arbitrum One. The destination is native ETH on Base. |

### When a checkout has enough USDC but no gas

The `base-gas` example checks the input formats for a separate gas top-up. The first step describes a market search. The second pins Arbitrum native USDC and Base ETH by chain and asset identifier. The all-zero address represents native ETH in the bridge API. It must never be used as a recipient. Neither step runs during validation.

To explore the [Arbitrum USDC to Base ETH market](https://www.bitpont.com/bridge/arbitrum/usdc/base/eth/#bridgeTicket), request a fresh estimate and check source gas, fees, the receiving address and minimum ETH. Confirm delivery on Base and refresh the gas estimate before separately approving any payment.

Read [the example inputs](examples/check.mjs). All three plans set a slippage limit of 50 basis points. Slippage limits are separate from fees. Success means Bitpont accepted the input shapes and reported public access for each proposed tool. Market availability, balances, fees and settlement remain unchecked.

## Check the same bridge plan over MCP

[Connect to Bitpont](https://www.bitpont.com/help/ai-agents/connect-bitpont-mcp/) over Streamable HTTP at `https://www.bitpont.com/api/v1/mcp?catalog=full`. See [client setup examples](https://github.com/bitpont/mcp-server#connect-to-the-hosted-server). Keep manual approval enabled because the full catalogue includes tools that can change state.

1. After initialization, call `tools/list`. Pass each `nextCursor` back as `cursor` until no cursor remains. The full catalogue has 1,253 tools across 32 pages.
2. Inspect `bitpont_checkWorkflow`. Check the input schema, `readOnlyHint: true` and `destructiveHint: false`. Stop if discovery fails, a schema differs or credentials are requested.
3. Review the JSON below as the `params` of one `tools/call` request. Approve only the validator. The inner `bridgeQuote` describes a proposed call. Do not invoke it separately.

```json
{
  "name": "bitpont_checkWorkflow",
  "arguments": {
    "calls": [
      {
        "tool": "bridgeQuote",
        "input": {
          "sourceChain": "evm:1",
          "from": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
          "destinationChain": "evm:8453",
          "to": "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
          "amount": "100000000",
          "slippageBps": 50
        }
      }
    ]
  }
}
```

**Compact clients only.** Replace `?catalog=full` with `?catalog=compact` on the same connection. Use `bitpont_getTool` to confirm public, read-only access with scope `discovery:read` for `bitpont_checkWorkflow`. In this mode, pass the example object as the arguments to `bitpont_callTool` after the same review. Never grant blanket approval to the dispatcher.

Check for `executed: false`, `validation: "input-schema"`, `valid: true` and one valid public `bridgeQuote` step. Stop there. A request to prepare, sign or submit falls outside this exercise.

## Before a live trade

Get a fresh quote for the [swap](https://www.bitpont.com/swap/sol/usdc/) or [bridge](https://www.bitpont.com/bridge/ethereum/usdc/base/usdc/) on Bitpont.com. Review the network, assets, minimum output, expiry, provider costs and [Bitpont fees](https://www.bitpont.com/fees/). Check the fee basis, asset, amount and recipient against the exact transaction before wallet approval. Stop and refresh the quote if any required terms are missing or have changed.

If a live submission times out, [recover the original ticket](https://www.bitpont.com/developers/agent-recovery/#next-action) in the same private workspace before retrying. Check the transaction identity and settlement separately. A [bridge](https://www.bitpont.com/help/ai-agents/cross-chain-bridge/) needs proof of destination delivery. A quoted fee alone is no proof of collection.

## Moving from version 0.1.0

This branch replaces the local practice server and its six transaction simulations with hosted input checks. There is no local server, signing helper, database or settlement simulation here. Retire your loopback connection before using these examples. Keep old practice keys, identifiers, receipts and databases local. They cannot be used to recover live transactions.

[Contributing](CONTRIBUTING.md) · [License](LICENSE) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md)
