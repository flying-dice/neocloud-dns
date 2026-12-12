<script>
  import { app, back, choose, current, deleteRecord, others } from './dns.svelte.js';
  import { answers, keyOf, tileSymbol } from './dns.js';

  let row = $derived(app.section === 'names' ? current() : undefined);
  let siblings = $derived(row ? others(row) : []);
</script>

<section id="detail" class="ui-workspace-detail ui-workspace-pane" aria-label="DNS details" data-testid="inspector"
  hidden={!app.board || app.section !== 'names'} inert={app.navOpen}>
  {#if row}
    <header class="ui-title-bar ui-workspace-detail-back">
      <button class="ui-toolbar-icon ui-toolbar-icon--glass" type="button" aria-label="Names" title="Names" data-action="back"
        data-testid="back-to-names" onclick={back}>
        <ui-image-view image="chevron.backward" point-size="19" symbol-weight="medium" aria-hidden="true"></ui-image-view>
      </button>
    </header>
    <div class="ui-workspace-scroll ui-detail-stack record" data-testid="record-detail">
      <header class="ui-inspector-header ui-inspector-header--stacked">
        <ui-icon-tile image={tileSymbol(row)} point-size="26"></ui-icon-tile>
        <h2 id="record-title" class="ui-inspector-header-title" tabindex="-1" data-testid="record-title">{row.name}</h2>
        <p class="ui-list-subtitle ui-list-secondary">Address record</p>
      </header>
      <section class="ui-section" aria-labelledby="answers-title">
        <h3 id="answers-title" class="ui-section-header">Answers for</h3>
        <ul class="ui-list ui-list--inset-grouped" data-testid="record-answers">
          {#each answers(row) as name (name)}
            <li class="ui-list-row">
              <span class="ui-list-content">
                <span class="ui-list-title">{name}</span>
                <span class="ui-list-footnote ui-list-secondary"><span class="ui-list-value--mono">{row.address}</span></span>
              </span>
            </li>
          {/each}
        </ul>
      </section>
      {#if siblings.length}
        <section class="ui-section" aria-labelledby="others-title">
          <h3 id="others-title" class="ui-section-header" data-testid="other-addresses-heading">Other addresses</h3>
          <ul class="ui-list ui-list--inset-grouped">
            {#each siblings as item (keyOf(item))}
              <li>
                <button class="ui-list-row" type="button" data-testid={'other-address-' + keyOf(item)} data-record={keyOf(item)}
                  onclick={() => choose(keyOf(item))}>
                  <span class="ui-list-content ui-list-value--mono">{item.address}</span>
                  <ui-image-view class="ui-list-chevron" image="chevron.forward" point-size="13" symbol-weight="semibold"
                    tint-color="currentColor" aria-hidden="true"></ui-image-view>
                </button>
              </li>
            {/each}
          </ul>
        </section>
      {/if}
      <section class="ui-section">
        <div>
          <button class="ui-action-button ui-action-button--large ui-action-button--danger" type="button" disabled={app.busy}
            data-action="delete" data-testid="delete-record" onclick={deleteRecord}>
            <ui-image-view image="trash" point-size="17" tint-color="currentColor" aria-hidden="true"></ui-image-view>
            <span>{siblings.length ? 'Delete This Address' : 'Delete Name'}</span>
          </button>
        </div>
        <p class="ui-section-footer">To change this address, delete the name and add it again.</p>
      </section>
    </div>
  {:else if app.board?.records.length}
    <div class="ui-workspace-scroll">
      <ui-content-unavailable-view layout="compact" heading-level="2" image="list.bullet.rectangle" data-testid="detail-empty"
        text="No Name Selected" secondary-text="Choose a name to see what the server answers for it."></ui-content-unavailable-view>
    </div>
  {/if}
</section>
