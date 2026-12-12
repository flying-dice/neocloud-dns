<script>
  import PaneHeader from './PaneHeader.svelte';
  import StatusDot from './StatusDot.svelte';
  import { app, offered } from './dns.svelte.js';

  let server = $derived(app.board.server);
  let can = $derived(offered());
</script>

<PaneHeader title="Log" />
<div class="ui-workspace-scroll ui-detail-stack page">
  {#if !can.has('log')}
    <section class="ui-section" data-testid="service-status">
      <ul class="ui-list ui-list--inset-grouped">
        <li class="ui-list-row">
          <StatusDot tone="gray" />
          <span class="ui-list-content">
            <span class="ui-list-title">DNS service unavailable</span>
            <span class="ui-list-subtitle ui-list-secondary">{server.problem}</span>
          </span>
        </li>
      </ul>
      <p class="ui-section-footer">Server log entries will appear once a DNS service is connected.</p>
    </section>
  {:else if server.docker_reachable === false}
    <ui-content-unavailable-view layout="compact" heading-level="2" image="shippingbox" data-testid="log-status"
      text="Docker Isn’t Reachable" secondary-text="The log is read from the server’s container. Connect to Docker from Overview."></ui-content-unavailable-view>
  {:else if !app.log?.lines}
    <ui-content-unavailable-view layout="compact" heading-level="2" image="text.alignleft" data-testid="log-status"
      text="No Log Yet" secondary-text="The server has no container. It writes here once it is turned on."></ui-content-unavailable-view>
  {:else}
    <section class="ui-section" aria-labelledby="log-title">
      <h2 id="log-title" class="ui-section-header">Container log</h2>
      <div class="ui-list ui-list--inset-grouped">
        <pre class="ui-list-row ui-list-value--mono log" data-testid="log-lines">{app.log.lines.join('\n')}</pre>
      </div>
      <p class="ui-section-footer">
        {app.board.settings.log_every
          ? 'Every question is listed. It updates every 2 seconds while the server runs.'
          : 'Only start-up is listed. Turn on Log Every Question in Settings to see each question. It updates every 2 seconds while the server runs.'}
      </p>
    </section>
  {/if}
</div>
