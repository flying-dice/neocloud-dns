# DNS for NeoCloud

Manage a real, durable list of DNS names and addresses and store port, upstream, and query logging preferences. The window searches records, shows other addresses, and supports deleting and undoing a record. A separately scoped agent access code grants list, add and remove on `/api/agent/records`. Namespace storage is the app’s own Postgres schema.

This prerelease manages records and settings. It cannot answer DNS questions, run or recreate a Docker DNS service, retrieve its logs, or inspect image/host state. The current NeoCloud node offers no DNS or Docker adapter and gives app sandboxes no raw sockets. An operator-installed adapter must apply revisions to a real DNS service and report its status before server controls can be enabled.

## Configuration

On VOS dev, anyone on the private tailnet can use DNS without a code. The operator enables this mode with `FLEET_ACCESS_MODE=private-tailnet` and sets `FLEET_APP_ORIGIN` to the exact browser origin for changes. The following bearer configuration applies to standalone deployments.

App routes are separate from NeoCloud’s control API authentication. Generate a 256-bit application access code as 64 hexadecimal characters and keep the code in your password manager. From a trusted operator shell, pipe the **SHA-256 digest of the ASCII code** to the app’s `ADMIN_TOKEN_SHA256` secret on the target node. The code itself stays out of NeoCloud secrets, browser storage, source and logs.

```sh
printf '%s' "$APP_ACCESS_CODE" | openssl dgst -sha256 -r | cut -d ' ' -f1 \
  | neocloud secret set dns ADMIN_TOKEN_SHA256 --url "$NEOCLOUD_URL"
```

Load a new app revision after setting or rotating the digest, since a loaded VM reads its deployment environment at startup. Open the app over HTTPS or loopback and enter the access code. Use a dedicated app origin when hosting untrusted apps on the same NeoCloud node.

For an agent, generate a **different** code and set its digest as `AGENT_TOKEN_SHA256`. The agent uses the raw code as the `Authorization: Bearer` value for `GET|POST|DELETE /api/agent/records`. Agent list returns records, server status and upstream addresses. The operator settings object, including the query logging preference, requires the operator code. Leave the agent digest unset if you need no agent access.

## Verification and releases

```sh
python3 -I scripts/check_links.py requirements
python3 -m unittest discover -s tests
npm ci --ignore-scripts --no-audit --no-fund
npm run build
node --check app/public/app.js
python3 scripts/package_release.py v0.1.0-fleet.1 dist
python3 scripts/package_sealed.py v0.1.0-fleet.1 dist --neoc /path/to/neoc
```

[Requirements](requirements/index.md) · [Approved OS 27 design and verification](requirements/designs/approved.md) · [GitHub releases](https://github.com/flying-dice/neocloud-dns/releases)

The sealed Linux archive uses neoc 0.4.0-alpha.2. Install the archive from GitHub through the NeoCloud catalog to a scratch node first. `GET /apps/dns/api/health` reports whether the preview is loaded and labels readiness as partial.
