# DNS for NeoCloud

Manage a real, durable list of DNS names and addresses and store port, upstream, and query logging preferences. The window searches records, shows other addresses, and supports deleting and undoing a record. Agents can list, add and remove records through `/api/agent/records`. Namespace storage is the app’s own Postgres schema.

This prerelease manages records and settings. It cannot answer DNS questions, run or recreate a Docker DNS service, retrieve its logs, or inspect image/host state. The current NeoCloud node offers no DNS or Docker adapter and gives app sandboxes no raw sockets. An operator-installed adapter must apply revisions to a real DNS service and report its status before server controls can be enabled.

## Access

Open DNS to view and edit saved records and settings. Anyone who can reach the app can use it. The agent records API exposes only its record operations.

## Verification and releases

```sh
python3 -I scripts/check_links.py requirements
python3 -m unittest discover -s tests
npm ci --ignore-scripts --no-audit --no-fund
npm run build
python3 scripts/package_release.py v0.1.0-fleet.1 dist
python3 scripts/package_sealed.py v0.1.0-fleet.1 dist --neoc /path/to/neoc
```

The window is a Svelte 5 app (`src/`) on the Fleet UI Kit pinned in `package.json`; `npm run build` writes the release files to `app/public/`, which is not committed. `npm run dev` serves it with Vite; set `DNS_API_ORIGIN` to an installed node to proxy `/api`.

[Requirements](requirements/index.md) · [Approved OS 27 design and verification](requirements/designs/approved.md) · [GitHub releases](https://github.com/flying-dice/neocloud-dns/releases)

The sealed Linux archive uses neoc 0.4.0-alpha.2. Install the archive from GitHub through the NeoCloud catalog to a scratch node first. `GET /apps/dns/api/health` reports whether the preview is loaded and labels readiness as partial.
