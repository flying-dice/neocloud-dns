<script>
  import DockerForm from './DockerForm.svelte';
  import PaneHeader from './PaneHeader.svelte';
  import StatusDot from './StatusDot.svelte';
  import { app, navigate, offered, retryServer, setServer } from './dns.svelte.js';
  import { dockerLabel, serverStatus, serverWarning } from './dns.js';

  let server = $derived(app.board.server);
  let can = $derived(offered());
  let status = $derived(serverStatus(server, app.board.settings.port, app.serverBusy));
  let warning = $derived(serverWarning(server, app.serverBusy));
  let names = $derived(new Set(app.board.records.map(row => row.name)).size);
  let unreachable = $derived(can.has('docker') && server.docker_reachable === false);
</script>

<PaneHeader title="Overview" />
<div class="ui-workspace-scroll ui-detail-stack page">
  {#if unreachable}
    <ui-content-unavailable-view layout="compact" heading-level="2" image="shippingbox" data-testid="docker-status"
      text="Docker Isn’t Reachable"
      secondary-text="The server runs in Docker, and nothing answered. Start Docker, or type the address of another one. Your names and settings are kept."></ui-content-unavailable-view>
    <DockerForm />
  {:else}
    <section class="ui-section" data-testid="service-status">
      <ul class="ui-list ui-list--inset-grouped">
        <li class="ui-list-row">
          <StatusDot tone={status.tone} />
          <span class="ui-list-content">
            <span class="ui-list-title">{server.supported ? 'DNS Server' : 'DNS service unavailable'}</span>
            <span class="ui-list-subtitle ui-list-secondary" data-testid="server-status">{server.supported ? status.text : server.problem}</span>
          </span>
          {#if can.has('control')}
            <ui-switch isOn={server.enabled} disabled={app.busy} aria-label="DNS Server" data-testid="server-switch"
              onvalueChanged={event => setServer(event.currentTarget)}></ui-switch>
          {/if}
        </li>
      </ul>
      {#if app.serverError}<p class="ui-section-footer ui-section-footer--error" role="alert">{app.serverError}</p>{/if}
      {#if !server.supported}
        <p class="ui-section-footer">Names and settings are saved here and can be edited while the service is unavailable.</p>
      {/if}
    </section>
    {#if warning}
      <ul class="ui-list ui-list--inset-grouped" role="group" aria-label="Server warning" data-testid="server-warning">
        <li class="ui-list-row">
          <span class="ui-list-state" data-tone="orange" aria-hidden="true">
            <ui-image-view image="exclamationmark.triangle.fill" point-size="17" tint-color="currentColor"></ui-image-view>
          </span>
          <span class="ui-list-content">
            <span class="ui-list-title">{warning.title}</span>
            <span class="ui-list-subtitle ui-list-secondary">{warning.reason}</span>
          </span>
          {#if can.has('control')}
            <button class="ui-action-button" type="button" disabled={app.busy} data-testid="server-retry" onclick={retryServer}>Retry</button>
          {/if}
        </li>
      </ul>
    {/if}
    <section class="ui-section" aria-labelledby="glance-title">
      <h2 id="glance-title" class="ui-section-header">At a glance</h2>
      <ul class="ui-list ui-list--inset-grouped">
        {#each [
          ['names', 'list.bullet.rectangle', 'Names', String(names)],
          ['settings', 'number', 'Port', String(app.board.settings.port)],
          ['settings', 'arrow.up.forward.circle', 'Upstream Servers', app.board.upstream.length ? String(app.board.upstream.length) : 'None'],
          ...(can.has('docker') ? [['settings', 'shippingbox', 'Docker', dockerLabel(server)]] : []),
        ] as [section, symbol, title, value] (title)}
          <li>
            <button class="ui-list-row" type="button" data-testid={'glance-' + title.toLowerCase().replace(' ', '-')} onclick={() => navigate(section)}>
              <span class="ui-list-media"><ui-image-view image={symbol} point-size="17" tint-color="currentColor" aria-hidden="true"></ui-image-view></span>
              <span class="ui-list-content">{title}</span>
              <span class="ui-list-secondary">{value}</span>
              <ui-image-view class="ui-list-chevron" image="chevron.forward" point-size="13" symbol-weight="semibold"
                tint-color="currentColor" aria-hidden="true"></ui-image-view>
            </button>
          </li>
        {/each}
      </ul>
      <p class="ui-section-footer">
        {server.supported
          ? 'The server is dnsmasq, in a container this app makes and keeps. It is removed when the server is turned off, and made again when something changes. Your names and settings are kept either way.'
          : 'Answering, turning the server on and off, and its log need an operator-installed DNS service adapter on this node.'}
      </p>
    </section>
  {/if}
</div>
