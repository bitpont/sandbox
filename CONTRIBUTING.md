# Contribute to Bitpont Sandbox

Use Node.js 24.2 or newer. Run the tests without contacting Bitpont.

```sh
node --test
```

## A first contribution

Add a test for a validation response that should stop the example. Mock the network, use synthetic data and verify the client makes no second request.

Keep each exercise limited to a documented public workflow check on Bitpont.com. Use fixed example inputs. Exclude credentials, private logs, real wallet data, alternate API hosts, provider calls, signing and submission. A new scenario needs a public schema and tests for success and failure. For sensitive reports use [Bitpont security](SECURITY.md).

CI runs the offline tests with read-only permissions. Contributions are distributed under the [integration license](LICENSE).
