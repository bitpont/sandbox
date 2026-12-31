# Bitpont Sandbox

Choose a task below to open it on Bitpont.com. To check the API inputs first, use [Bitpont’s hosted workflow validator](https://www.bitpont.com/help/ai-agents/validate-agent-workflows/). It checks field formats and access requirements without running the proposed calls. No wallet, account, API key or funds are needed for validation.

## Choose a task

| Example | Open on Bitpont.com | What to check |
| --- | --- | --- |
| `swap` | [Review SOL to USDC on Solana](https://www.bitpont.com/swap/sol/usdc/?utm_source=github&utm_medium=repository&utm_campaign=sandbox&utm_content=swap) | Check the SOL and USDC mints in order. The input is 10,000,000 lamports (0.01 SOL). |
| `bridge` | [Compare USDC routes from Ethereum to Base](https://www.bitpont.com/bridge/ethereum/usdc/base/usdc/?utm_source=github&utm_medium=repository&utm_campaign=sandbox&utm_content=bridge) | Match each USDC contract to its chain. The input is 100,000,000 base units (100 USDC). |
| `base-gas` | [Review a Base gas top-up from Arbitrum USDC](https://www.bitpont.com/bridge/arbitrum/usdc/base/eth/?utm_source=github&utm_medium=repository&utm_campaign=sandbox&utm_content=base-gas) | Use 25 USDC on Arbitrum One as the source and native ETH on Base as the destination. |
| `discovery` | [Find USDC markets on Base](https://www.bitpont.com/swap/base/markets/?utm_source=github&utm_medium=repository&utm_campaign=sandbox&utm_content=discovery) | Find USDC on chain `evm:8453`. Compare the contract address, since similar symbols can appear together. |
| `earn` | [Inspect Aave V3 USDC lending on Base](https://www.bitpont.com/earn/base/aave/usdc/?utm_source=github&utm_medium=repository&utm_campaign=sandbox&utm_content=earn) | Filter by network, protocol, asset and lending category. Rates and available liquidity need a current market read. |
| `perps` | [Review the GMX ETH perpetual on Arbitrum](https://www.bitpont.com/perps/arbitrum/eth/?utm_source=github&utm_medium=repository&utm_campaign=sandbox&utm_content=perps) | Pin the venue to GMX, the network to Arbitrum and the market type to perpetual. |
| `liquidity` | [Find USDC liquidity pairs on Base](https://www.bitpont.com/liquidity/pairs/?utm_source=github&utm_medium=repository&utm_campaign=sandbox&utm_content=liquidity) | Use `q` for the text search. Filter by Base and compare both token addresses before picking a pool. |
| `portfolio` | [Review lending positions in Portfolio](https://www.bitpont.com/portfolio/earn/?utm_source=github&utm_medium=repository&utm_campaign=sandbox&utm_content=portfolio) | Look up the requirements to withdraw supplied USDC from Aave on Base. This example reads no account or balance. |
| `treasury` | [Explore Safe bulk payments on Ethereum](https://www.bitpont.com/treasury/ethereum/bulk-payments/?utm_source=github&utm_medium=repository&utm_campaign=sandbox&utm_content=treasury) | Find payment tools for a Safe. No recipients, amounts or proposals are sent. |
| `operations` | [Open the Base lending workflow](https://www.bitpont.com/operations/?utm_source=github&utm_medium=repository&utm_campaign=sandbox&utm_content=operations#goal=lending&network=base) | Check the lending goal and Base network together. No run is created. |
| `options` | [Explore ETH options on Derive](https://www.bitpont.com/options/eth/?utm_source=github&utm_medium=repository&utm_campaign=sandbox&utm_content=options) | Search for the ETH underlying. An expiry, strike and option side would identify a particular contract. |
| `hyperliquid` | [Review the BTC perpetual on Hyperliquid](https://www.bitpont.com/perps/hyperliquid/btc/?utm_source=github&utm_medium=repository&utm_campaign=sandbox&utm_content=hyperliquid) | Limit the BTC search to Hyperliquid perpetuals to exclude spot markets. |
| `business` | [Explore wallet integrations](https://www.bitpont.com/business/wallets/?utm_source=github&utm_medium=repository&utm_campaign=sandbox&utm_content=business) | Check the integration directory request, then review the wallet funding guide. |
| `referrals` | [Review referral terms and wallet requirements](https://www.bitpont.com/referrals/?utm_source=github&utm_medium=repository&utm_campaign=sandbox&utm_content=referrals) | Inspect the proposed schema lookup for `referralIntent`. It never requests a wallet proof or payout. |

## Validate one example

Use Node.js 24.2 or newer on the `main` branch. No package installation is required.

```sh
git clone https://github.com/bitpont/sandbox.git
cd sandbox
node examples/check.mjs --list
node examples/check.mjs earn
```

`--list` works offline. Replace `earn` with any name in the table. The `earn` command sends one fixed plan to `https://www.bitpont.com/api/v1/agent/workflow/check`. A successful check prints the proposed tool name and an optional link to the Aave V3 USDC market on Base. The command never opens the link.

The client rejects redirects, incomplete or stale results and steps that require an existing workspace. Review [the exact inputs](examples/check.mjs) before use. The swap, bridge and gas examples specify a slippage limit of 50 basis points. The validator does not check fees, rates, balances, liquidity or delivery. Using the live product is a separate step and can require a wallet.

Links in the table and terminal identify the example and where the link appeared. They contain no wallet or visitor identifier. Validation sends only the proposed calls.

### When a checkout has enough USDC but no gas

The `base-gas` example checks the input formats for a separate gas top-up. The first step describes a market search. The second pins Arbitrum native USDC and Base ETH by chain and asset identifier. The all-zero address represents native ETH in the bridge API. It must never be used as a recipient. Neither step runs during validation.

To explore the [Arbitrum USDC to Base ETH market](https://www.bitpont.com/bridge/arbitrum/usdc/base/eth/#bridgeTicket), request a fresh estimate and check source gas, fees, the receiving address and minimum ETH. Confirm delivery on Base and refresh the gas estimate before separately approving any payment.

## Check the same bridge plan over MCP

[Connect to hosted Bitpont MCP](https://www.bitpont.com/help/ai-agents/connect-bitpont-mcp/) over Streamable HTTP at `https://www.bitpont.com/api/v1/mcp`. Keep manual approvals enabled. [Client setup examples](https://github.com/bitpont/mcp-server#connect-to-the-hosted-server) are available on GitHub.

1. After initialization, use `tools/list` to find `bitpont_getToolSchema` and `bitpont_callTool`. If your client has a different catalog, check the connection URL first.
2. Ask `bitpont_getToolSchema` for `{"name":"bitpont_checkWorkflow"}`. Confirm public, read-only access, scope `discovery:read` and the required `calls` array. Stop if the schema or permissions differ.
3. Run `node examples/check.mjs --mcp bridge` to print the following `tools/call` parameters offline. Review the nested arguments. Approve only this validation request. Never grant blanket approval to the dispatcher or run the inner quote.

```json
{
  "name": "bitpont_callTool",
  "arguments": {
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
}
```

Look for `resource: "agent.checkWorkflow"`, `state: "available"`, `executed: false`, `validation: "input-schema"`, `valid: true`, no issues and one valid, public `bridgeQuote` step. Stop there. To inspect another plan offline, replace `bridge` with its example name.

## Before a live trade

Get a fresh quote for the [swap](https://www.bitpont.com/swap/sol/usdc/) or [bridge](https://www.bitpont.com/bridge/ethereum/usdc/base/usdc/) on Bitpont.com. Review the network, assets, minimum output, expiry, provider costs and [Bitpont fees](https://www.bitpont.com/fees/). Check the fee basis, asset, amount and recipient against the exact transaction before wallet approval. Stop and refresh the quote if any required terms are missing or have changed.

If a live submission times out, [recover the original ticket](https://www.bitpont.com/developers/agent-recovery/#next-action) in the same private workspace before retrying. Check the transaction identity and settlement separately. A [bridge](https://www.bitpont.com/help/ai-agents/cross-chain-bridge/) needs proof of destination delivery. A quoted fee alone is no proof of collection.

## Moving from version 0.1.0

This branch replaces the local practice server and its six transaction simulations with hosted input checks. There is no local server, signing helper, database or settlement simulation here. Retire your loopback connection before using these examples. Keep old practice keys, identifiers, receipts and databases local. They cannot be used to recover live transactions.

[Contributing](CONTRIBUTING.md) · [License](LICENSE) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md)
