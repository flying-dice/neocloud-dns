# DNS approved OS 27 baseline

Approved in [NEOC-580](https://flying-dice.atlassian.net/browse/NEOC-580) against the [immutable migration review](https://github.com/flying-dice/neocloud-apps/blob/bfb6c0c06ed44d9dfe0c6b226ed6769508f802b2/design/2026-12-03-migration-review/README.md).

[Phone](approved/iphone.png) · [iPad](approved/ipad.png) · [Review card](https://github.com/flying-dice/neocloud-apps/blob/bfb6c0c06ed44d9dfe0c6b226ed6769508f802b2/design/2026-12-03-migration-review/12-dns.png)

Source requirements were transferred from the [NeoC DNS vault](https://github.com/flying-dice/neoc/tree/ff2d6793/apps/dns/requirements). The archived VOS design remains for requirements traceability. The approved OS 27 pictures govern the port.

## Fleet browser window

The Fleet UIKit window follows the approved iPad split view and phone stack. The [Fleet story](../stories/016-fleet-dns.md) specifies browser access, saved records and settings, and the unavailable service state.

The window is built as a Svelte app on the shared Fleet UI Kit. Following the [portfolio decisions of 12 December 2026](https://github.com/flying-dice/neocloud-apps/blob/main/design/2026-12-12-portfolio-decisions.md), the server's status sentence under Overview, the on/off switch, the not-answering warning with Retry, the container log and the Docker in use are built against a fixture provider that reports `server.supported` with `capabilities` (`control`, `log`, `docker`) and serves the approved card's data. The qualified provider reports none of these, so the release keeps the Service unavailable state in Overview and Log. The live wiring is tracked in [NEOC-616](https://flying-dice.atlassian.net/browse/NEOC-616).

### Design note: the server's dot

The card draws the dot beside "Answering on port 53" in the bright system green `#34c759`. On the sidebar's `#f2f2f7` it has a contrast of 2.0:1, below the 3:1 a meaningful graphic needs. The Fleet window uses `#009a41`, the closest green (same OKLCH hue, lower lightness) that keeps 3:1 on the sidebar (3.3:1), on a white row (3.7:1) and on the selected row's tint wash (3.0:1). Dark mode uses the dark system green `#30d158` (8.4:1 on the dark sidebar). The sentence beside the dot is in the label colour, as on the card.

## Installed Fleet window

The captures show six saved test records from the real DNS app database. On the iPad, the sidebar and the selected record are visible together. The iPhone uses a navigation stack.

| Device | Light | Dark |
| --- | --- | --- |
| iPad | [Light window](images/dns-fleet-ipad-light.png) | [Dark window](images/dns-fleet-ipad-dark.png) |
| iPhone | [Light window](images/dns-fleet-iphone-light.png) | [Dark window](images/dns-fleet-iphone-dark.png) |

## Original Framework7 port verification

The package was deployed from its release-format archive to an isolated NeoCloud node. Chromium exercised the Framework7 9.4.0 window at 402 × 874 (3×) and 1032 × 1376 (2×), matching the original PNG dimensions.

[Compact web PNG](verification/iphone-web.png) · [iPad web PNG](verification/ipad-web.png)

- Verified valid IPv4 and canonical IPv6, rejection of malformed IPv4, case and trailing-dot normalization, duplicate refusal, persisted port/upstream settings and record deletion.
- Verified a scoped agent code can list/add/remove and cannot change settings.
- Loaded the six reserved test records from the approved picture through the real application API. Their deployment was only the scratch node.
- [Phone PNG diff](verification/iphone-diff.png) and [iPad PNG diff](verification/ipad-diff.png) compare equal-size native and Chromium images using Pixelmatch 7.1.0 at threshold 0.15. The differences were 3.35% and 2.00%, respectively. System status bars, typography, spacing and the genuine unavailable service state differ. This is verification of record browsing, not DNS serving.
