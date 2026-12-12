<script>
  import { UIButtonConfiguration } from '../node_modules/uikit-lit/dist/components/atoms/button.js';
  import PaneHeader from './PaneHeader.svelte';
  import { app, choose, openEditor, records, search, visible } from './dns.svelte.js';
  import { countText, keyOf, tileSymbol } from './dns.js';

  let rows = $derived(visible());
</script>

<PaneHeader title="Names" add />
<div class="ui-list-header names-header">
  <p id="names-count" class="ui-list-header-summary" aria-live="polite" data-testid="names-count">{countText(rows)}</p>
  <ui-search-text-field id="search" appearance="grouped" placeholder="Search names" accessibility-label="Search names"
    clear-button-mode="whileEditing" maxlength="254" text={app.query} data-testid="search-names"
    oneditingChanged={event => search(event.detail.text)}></ui-search-text-field>
</div>
<div class="ui-workspace-scroll ui-list-stack names">
  {#if rows.length}
    <ul id="name-rows" class="ui-list ui-list--plain ui-list--grouped-media" aria-label="Names" data-testid="name-rows">
      {#each rows as row (keyOf(row))}
        {@const key = keyOf(row)}
        <li data-testid={'name-record-' + key}>
          <button id={'row-' + key} class="ui-list-row ui-list-row--media" type="button" data-testid="record-row" data-record={key}
            aria-current={!app.compact && key === app.selected ? 'true' : undefined} onclick={() => choose(key)}>
            <ui-icon-tile image={tileSymbol(row)}></ui-icon-tile>
            <span class="ui-list-content">
              <span class="ui-list-title">{row.name}</span>
              <span class="ui-list-footnote ui-list-secondary"><span class="ui-list-value--mono">{row.address}</span></span>
              {#if row.subdomains}<span class="ui-list-footnote ui-list-secondary"><span>Also *.{row.name}</span></span>{/if}
            </span>
            <ui-image-view class="ui-list-accessory ui-list-chevron ui-workspace-compact-accessory" image="chevron.forward"
              point-size="13" symbol-weight="semibold" tint-color="currentColor" aria-hidden="true"></ui-image-view>
          </button>
        </li>
      {/each}
    </ul>
  {:else if app.query.trim()}
    <ui-content-unavailable-view layout="compact" heading-level="2" image="magnifyingglass" data-testid="empty"
      text="No matching names" secondary-text={'Nothing matches “' + app.query.trim() + '”.'}></ui-content-unavailable-view>
  {:else}
    <ui-content-unavailable-view layout="compact" heading-level="2" image="list.bullet.rectangle" data-testid="empty"
      text="No Names" secondary-text="Give a device a name, like nas.example.test, and DNS answers with its address.">
      {#if !records().length}
        <ui-button configuration={UIButtonConfiguration.filled()} title="Add Name" data-action="add" onprimaryActionTriggered={openEditor}></ui-button>
      {/if}
    </ui-content-unavailable-view>
  {/if}
</div>
