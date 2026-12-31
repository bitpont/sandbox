# Changelog

## Unreleased

Add eleven public input checks across the remaining product groups. Choose a task with `--list`, preview the default hosted MCP request offline with `--mcp`, or validate one plan and follow its product link. The existing swap, bridge and Base gas commands still work.

Breaking change. Replace the standalone REST and MCP practice server, package entry point and local transaction simulations with hosted swap and bridge input checks. See [migration guidance](README.md#moving-from-version-010). CI now checks examples without publishing releases.

## 0.1.0 · 2026-12-18

Exercise six scenarios across two transports. Recover a lost response by checking the original receipt. Append a disposable signer factory to the published practice server for the standalone demo.
