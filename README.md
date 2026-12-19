# Bitpont Sandbox

What should a trading agent do when its submission reaches the server but the response never arrives? Rehearse that failure and five other scenarios through Bitpont’s local REST and MCP interfaces.

## Compare with hosted Bitpont

For an interrupted operation on Bitpont.com, [check the recovery guide](https://www.bitpont.com/developers/agent-recovery/#next-action). Recovery uses the original workspace and request or execution ID. Keep this demo’s signer, IDs and simulated receipts local.

To try the hosted service separately, [run a public market lookup](https://www.bitpont.com/help/ai-agents/#agent-try) or [connect your MCP client](https://www.bitpont.com/help/ai-agents/connect-bitpont-mcp/). The hosted server starts with search, schema lookup and dispatch. The six practice tools belong to the local sandbox.

## Recover a lost response

Use Node.js 24.2 or newer. After cloning, everything runs offline with no package installation, API key or funded wallet.

```sh
git clone https://github.com/bitpont/sandbox.git
cd sandbox
node examples/lost-response.mjs
```

The [demo](examples/lost-response.mjs) creates a disposable signer, saves the request ID and computes the expected transaction hash. The sandbox records the submission, then returns a simulated error. The client looks up the original request, matches both identifiers and reads the receipt.

```text
Prepared request bdb0fb04-a83f-4c89-bcad-c8bdd593ffbc
Expected hash    0x347430eb09071de2d836825aa06c2d6df2f29aaf8ce1c345765c712f3cb7f51e
Acknowledgement lost. Looking up the original request.
Recovered hash   0x347430eb09071de2d836825aa06c2d6df2f29aaf8ce1c345765c712f3cb7f51e
Outcome          finalized (simulated)
```

Your IDs will differ. The hashes should match. The [tests](test/sandbox.test.mjs) verify that the demo submits exactly once and stops on a mismatched hash.

## Run all six scenarios

```sh
node bitpont-practice.mjs --check
node --test
```

The first command runs all six scenarios over both REST and MCP. The second includes those 12 checks and additional assertions on recovery and receipts. Both use temporary loopback ports and in-memory databases.

| Scenario | Expected behavior |
| --- | --- |
| `swap` | Read the finalized receipt and simulated output. |
| `expired-quote` | Stop at the expiry check before signing. |
| `insufficient-gas` | Stop at the gas reserve check. |
| `partial-fill` | Record one unit filled and two still outstanding. |
| `lost-response` | Recover the existing submission by request ID. |
| `bridge-refund` | Keep the reported refund unverified until there is evidence of delivery. |

## Connect your own client

Run `node bitpont-practice.mjs` and leave it running. Use a local client that sends JSON POST requests to `127.0.0.1`. The server rejects browser requests with an Origin header.

- **MCP** — Connect to `http://127.0.0.1:8788/api/v1/mcp` and call `tools/list` to discover the six practice tools.
- **REST** — Start at `http://127.0.0.1:8788/api/v1/practice/start`. The [demo](examples/lost-response.mjs) shows the request bodies and endpoint sequence.

The standalone server saves tickets in `bitpont-practice.sqlite` across restarts. Set `BITPONT_PRACTICE_DB` to `:memory:` for a disposable session or set `PORT` to choose another port.

All balances, fills and receipts are simulated. The sandbox checks fixture signatures on chain ID 31337 and has no blockchain connection. Use only disposable test wallets. Never enter private keys or seed phrases.

## Source and license

The [Bitpont practice server](https://www.bitpont.com/developers/quickstart/) targets API revision 1.36.0. This repository preserves the [downloaded bundle](https://www.bitpont.com/assets/sdk/bitpont-practice.mjs) and appends `createPracticeSigner()` so the demo can reuse its bundled wallet implementation.

[License](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md) · [API documentation](https://www.bitpont.com/developers/)

[First contribution](CONTRIBUTING.md#a-first-contribution) · [License](LICENSE) · [Security](SECURITY.md)
