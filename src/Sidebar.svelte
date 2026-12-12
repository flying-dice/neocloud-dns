<script>
  import StatusDot from './StatusDot.svelte';
  import { app, navigate, sections, setNavigation } from './dns.svelte.js';
  import { serverStatus } from './dns.js';

  let status = $derived(app.board && serverStatus(app.board.server, app.board.settings.port, app.serverBusy));
</script>

<aside id="sidebar" class="ui-workspace-primary ui-workspace-pane" aria-label="DNS sidebar" data-testid="sidebar"
  hidden={!app.board} inert={!app.navOpen && !app.wide}>
  <header class="ui-title-bar">
    <button id="sidebar-close" class="ui-toolbar-icon ui-toolbar-icon--glass ui-workspace-primary-back ui-workspace-compact-toggle"
      type="button" aria-label="Back to DNS" data-action="close-drawer" data-testid="sidebar-close" onclick={() => setNavigation(false)}>
      <ui-image-view image="chevron.backward" point-size="19" symbol-weight="medium" aria-hidden="true"></ui-image-view>
    </button>
  </header>
  <header class="ui-title-bar heading">
    <h2 id="sidebar-title" class="ui-title-bar-title" tabindex="-1">DNS</h2>
  </header>
  <nav class="ui-workspace-scroll ui-sidebar-content sections" aria-label="Sections">
    <ul class="ui-list ui-list--spaced">
      {#each sections as section (section.id)}
        <li>
          <!-- Overview's status sentence wraps under its title; the card keeps the glyph on the title's line. -->
          <button id={'nav-' + section.id} class="ui-list-row ui-list-row--sidebar" class:ui-list-row--media-first-line={section.id === 'overview'}
            type="button" data-testid={'nav-' + section.id}
            aria-current={!app.compact && app.section === section.id ? 'true' : undefined} onclick={() => navigate(section.id)}>
            <span class="ui-list-media"><ui-image-view image={section.symbol} point-size="17" tint-color="currentColor" aria-hidden="true"></ui-image-view></span>
            <span class="ui-list-content">
              <span class="ui-list-title">{section.title}</span>
              {#if section.id === 'overview' && status}
                <span class="status" data-testid="sidebar-status"><StatusDot tone={status.tone} /><span class="ui-list-subtitle">{status.text}</span></span>
              {/if}
            </span>
            <ui-image-view class="ui-list-chevron ui-workspace-compact-accessory" image="chevron.forward" point-size="13"
              symbol-weight="semibold" tint-color="currentColor" aria-hidden="true"></ui-image-view>
          </button>
        </li>
      {/each}
    </ul>
  </nav>
</aside>
