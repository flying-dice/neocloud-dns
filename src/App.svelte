<script>
  import { UIButtonConfiguration } from '../node_modules/uikit-lit/dist/components/atoms/button.js';
  import { onMount } from 'svelte';
  import AddSheet from './AddSheet.svelte';
  import Log from './Log.svelte';
  import NameDetail from './NameDetail.svelte';
  import Names from './Names.svelte';
  import Overview from './Overview.svelte';
  import Settings from './Settings.svelte';
  import Sidebar from './Sidebar.svelte';
  import { app, current, openBoard, setNavigation, start, undoDelete } from './dns.svelte.js';

  onMount(start);
</script>

<ui-window draws-system-chrome="false" tint-color="light-dark(#00c3d0, #00d2e0)">
  <main id="workspace" class="ui-workspace" class:ui-workspace--hide-primary={!app.board}
    class:ui-workspace--no-detail={!app.board || app.section !== 'names'} class:show-primary={app.navOpen}
    class:show-detail={app.section === 'names' && !!current()} data-testid="workspace">
    <Sidebar />
    <section id="primary" class="ui-workspace-list ui-workspace-pane" class:ui-workspace-list--plain={app.section === 'names'}
      aria-label="DNS" data-testid="inventory" inert={app.navOpen}>
      {#if !app.board}
        <header class="ui-title-bar heading"><h1 id="primary-title" class="ui-title-bar-title" tabindex="-1">DNS</h1></header>
        <div class="ui-workspace-scroll">
          <ui-content-unavailable-view layout="compact" heading-level="2" role="status" data-testid="board-status"
            configuration={app.problem ? 'empty' : 'loading'} image="exclamationmark.triangle"
            text={app.problem ? 'Names Didn’t Load' : 'Loading names…'} secondary-text={app.problem}>
            {#if app.problem}
              <ui-button configuration={UIButtonConfiguration.filled()} title="Retry" data-action="retry-board" onprimaryActionTriggered={openBoard}></ui-button>
            {/if}
          </ui-content-unavailable-view>
        </div>
      {:else if app.section === 'names'}
        <Names />
      {:else if app.section === 'overview'}
        <Overview />
      {:else if app.section === 'log'}
        <Log />
      {:else}
        <Settings />
      {/if}
    </section>
    <NameDetail />
    <div class="ui-workspace-scrim" aria-hidden="true" data-testid="sidebar-scrim" onclick={() => setNavigation(false)}></div>
  </main>
  <AddSheet />
  <div id="feedback" role="status" aria-live="polite">
    {#if app.toast}
      <p class="ui-toast" data-testid="toast">
        <ui-image-view image="checkmark.circle.fill" point-size="17" tint-color="currentColor" aria-hidden="true"></ui-image-view>
        <span>{app.toast}</span>
        {#if app.undo}
          <button class="ui-toast-action" type="button" data-action="undo" data-testid="undo-delete" onclick={undoDelete}>Undo</button>
        {/if}
      </p>
    {/if}
  </div>
</ui-window>
