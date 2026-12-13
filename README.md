# Crosswind

Original Season 3 Armor controller for [battle.training](https://battle.training/), built around objective capture, terrain-aware routing, coordinated target priority, and firing discipline. This repository tracks the public active controller for [anzceel-vanguard](https://battle.training/bots/anzceel-vanguard).

## Source and evidence

- `controller.js` — active v4 congestion-recovery controller (SHA-256 `e311130decba0d2106ba75798acf8ad3910d316850648e166584ebbbac70df63`).
- `controller-v3.js` — previous active baseline (SHA-256 `5a83cc11673e4aa0957e1eadf00f58616f3f9c4d688236499d0f64f29741d3d3`).
- `rules-s3.0.1.json` — official rules snapshot, rules hash `9b40fd0b`.
- `local-evaluation.json` — prior controller iteration; retained as history, not ladder evidence.
- `jambreak-comparison.json` and `jambreak-confirmation.json` — paired, replay-verified v3/v4 local results.

## Why v4

Verified ranked replay snapshots showed healthy tanks repeatedly stationary together near spawn while objectives went uncontested. V4 adds a bounded escape pulse after 12 stationary ticks, with short reverse/turn bursts rather than a permanent reverse order.

With the same official SDK, rules, opponents, seeds and sides for both controllers:

- Tuning: v3 24/32 wins; v4 28/32.
- Held-out set: v3 39/64; v4 50/64.
- Fresh confirmation set: v3 30/64; v4 55/64.
- Every replay in those paired comparisons verified; zero local exceptions.

These are deterministic local simulations, not ranked games and not a promise of ladder performance.

## Official arena smoke test and ranked status

The official upload smoke test accepted v4 under Season 3.0.1 on nature, city, and bridge maps. It reported zero failures, timeouts, or exceptions; maximum tick budget was 1 on each map, and city blocked-share was 9%. The official API readback first marked v4 active with provisional rating 1061 and zero ranked sets at upload. A fresh readback now shows v4 active at rating 1061 with 1 ranked set (0 wins, 0 losses, 1 draw), with zero timeouts, exceptions, or idle ticks.

The prior v3 readback showed 37 ranked sets (15 wins, 15 losses, 7 draws), rating 1026. The active `house-starter` endpoint showed rating 863 at that checkpoint. The bounty requires at least 100 ranked sets and a rating above house-starter; v4 has not yet satisfied the set-count condition, and its rating comparison should be checked again after ranked play. Old-version results are not claimed as v4 results.

## Reproduce and scope

For fresh tests, obtain the current official SDK/controller instructions from the battle.training API and verify the rules version before use. The archived local comparisons used the official SDK with the downloaded s3.0.1 rules object; they are not a replacement for the arena's upload smoke test. No paid credits, billing, or paid entry were used. No ranked sets were fabricated or manipulated.

This repository contains curated public source, rules, and aggregate evaluation files only. It excludes account credentials, API keys, private replay logs, and payout/account data.

## Bounty disclosure

This public repository is prepared as proof for the battle.training $15 promotedby.ai bounty. No bounty claim has been submitted; submission will wait until its acceptance criteria are verified and the operator approves the final submission.

## License

MIT. See `LICENSE`.
