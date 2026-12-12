<script>
  /** A section's round toolbar buttons over its large title, as on the card. */
  import { app, openEditor, setNavigation } from './dns.svelte.js';

  let { title, add = false } = $props();
</script>

<header class="ui-title-bar">
  <button id="sidebar-toggle" class="ui-toolbar-icon ui-toolbar-icon--glass ui-workspace-toggle" type="button" aria-label="DNS navigation"
    title="DNS navigation" aria-controls="sidebar" aria-expanded={app.navOpen} data-action="drawer" data-testid="sidebar-toggle"
    onclick={() => setNavigation(true)}>
    <ui-image-view image="chevron.backward" point-size="19" symbol-weight="medium" aria-hidden="true"></ui-image-view>
  </button>
  {#if add}
    <div class="ui-title-bar-actions">
      <button class="ui-toolbar-icon ui-toolbar-icon--glass" type="button" aria-label="Add Name" title="Add Name" data-action="add"
        data-testid="add-name" onclick={openEditor}>
        <ui-image-view image="plus" point-size="19" symbol-weight="medium" aria-hidden="true"></ui-image-view>
      </button>
    </div>
  {/if}
</header>
<header class="ui-title-bar heading">
  <h1 id="primary-title" class="ui-title-bar-title" tabindex="-1">{title}</h1>
</header>
