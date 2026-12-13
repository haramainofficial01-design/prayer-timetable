# Contributing

A helpful first contribution is a small, fictional schedule that reproduces a display or validation issue. Check [existing issues](https://github.com/haramainofficial01-design/prayer-timetable/issues) before opening a new one. For sensitive reports follow [SECURITY.md](SECURITY.md). Follow our [code of conduct](CODE_OF_CONDUCT.md).

Use Node 22 and 24. Run `node --test timetable.test.mjs` and try the README commands. Keep tests offline. Keep public examples fictional. Include a regression test with a fix. For translation changes include the intended meaning and request a fluent review. For HTML changes check all languages in print, with large text and on a narrow screen.

## Maintainer checklist

Review changes to accepted inputs first, including malformed rows, midnight and stale feeds. Check both CI versions and inspect output for each language. Verify a clean copy runs without installation. Update the changelog and document any incompatible changes before tagging a reviewed revision. Never publish private feeds or machine-generated logs.
