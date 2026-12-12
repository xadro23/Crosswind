# Crosswind

Original Season 3 Armor controller for [battle.training](https://battle.training/), written for deterministic tactical play. The controller prioritizes objective capture, uses terrain-aware routing, coordinates focus fire, and avoids blocked firing lanes.

## Contents

- `controller.js` — exact source of the active v3 controller (`SHA-256: 5a83cc11673e4aa0957e1eadf00f58616f3f9c4d688236499d0f64f29741d3d3`).
- `rules-s3.0.1.json` — downloaded official Season 3.0.1 rules snapshot used for local comparison (`rules hash: 9b40fd0b`).
- `local-evaluation.json` — paired local comparison report. It is explicitly simulation evidence, not ranked ladder results.

## Verification and limits

The saved paired evaluation tested the active v3 controller and an experimental v4 candidate against the same opponents, seeds, sides, and rules. On the 80 held-out games, v3 won 69 and v4 won 66; therefore v4 did not meet the improvement gate and was not uploaded. The 120 reported replay verifications cover those local test games; local simulations do not count toward the campaign's ranked-set requirement.

The official public API readback showed v3 active with no timeouts, exceptions, or idle ticks. At the last recorded live readback the bot had 17 ranked sets; it has not yet met the bounty requirement of 100 ranked sets. The campaign's live ladder response did not include a `house-starter` reference entry, so no claim that the rating exceeds house-starter is made here. Both acceptance checks must be verified from authoritative live data before requesting the bounty.

The local harness used the official SDK with the downloaded s3.0.1 rules object. This does not claim the SDK itself is a native s3.0.1 release or substitute for the arena's upload smoke test. No credits, billing, or paid entry were used. No ranked sets were fabricated or manipulated.

## Reproduce

This repository intentionally avoids bundling campaign credentials, account data, API keys, private replay logs, or user-specific payout details. For fresh simulations, obtain the current official SDK and controller contract from the battle.training API documentation, inspect their versions, and follow the official local testing instructions. Do not interpret any local result as ranked progress.

## License

MIT. See `LICENSE`.
