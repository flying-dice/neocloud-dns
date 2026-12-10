# DNS on NeoCloud Fleet

The Fleet window manages saved address records and DNS settings in the app's Postgres schema. Without a host adapter, Overview and Log display the unavailable service state. Port, upstream addresses and logging remain editable as saved preferences. The server lifecycle, Docker connection, live query log and actual DNS answers require an adapter and are outside this release.

## Acceptance criteria

- The private VOS tailnet deployment opens Names directly, with no account, pairing or access code. Opening DNS first reads its board. An unavailable board reports its reason and offers Retry. Standalone bearer deployments show Unlock on a credential challenge and keep that code in page memory. Private mode limits browser writes to the configured app origin.
- Names opens in a sidebar/list/detail layout on iPad and a navigable stack on phone. The list shows counts, filters by name or address, shows each address separately, and opens exact and wildcard answers in the detail. Keyboard focus follows navigation.
- Add retains refused input, identifies the field or duplicate that needs attention, and lets the operator discard a nonempty draft or keep editing. Successful add selects the saved record. Delete targets only the selected address and offers Undo.
- Port, upstream addresses and logging save independently. Saving or reverting one field preserves other field drafts. The unavailable state remains visible in Overview and Log.
- The separately configured agent code can list, add and remove records through the scoped API. Agent list returns records, server status and the upstream address array. The operator settings object, including the logging preference, is available only to the operator code.
