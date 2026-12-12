<script>
  import { addRecord, app, canAdd, cancelEditor, checkField, discardEditor, editField, editorError } from './dns.svelte.js';

  let sheet = $state();
  let discard = $state();

  $effect(() => {
    if (app.editor && !sheet.open) sheet.showModal();
    if (!app.editor && sheet.open) sheet.close();
  });
  $effect(() => {
    if (app.discard && !discard.open) discard.showModal();
    if (!app.discard && discard.open) discard.close();
  });
</script>

<dialog bind:this={sheet} class="ui-sheet ui-sheet--form" id="edit-popup" aria-labelledby="edit-title"
  oncancel={event => { event.preventDefault(); cancelEditor(); }}>
  {#if app.editor}
    <h2 id="edit-title">Add Name</h2>
    <form id="record-form" class="ui-sheet-form add-form" data-testid="record-form" novalidate
      onsubmit={event => { event.preventDefault(); void addRecord(); }}>
      <label for="record-name">Name</label>
      <!-- svelte-ignore a11y_autofocus (the sheet opens on its first field) -->
      <input id="record-name" data-testid="record-name" name="name" autocapitalize="none" maxlength="254" spellcheck="false"
        placeholder="nas.example.test" aria-describedby="record-error" aria-invalid={app.editor?.issues.name ? 'true' : undefined}
        required autofocus value={app.editor?.name} oninput={event => editField('name', event.currentTarget.value)}
        onblur={() => checkField('name')}>
      <label for="record-address">Address</label>
      <input id="record-address" data-testid="record-address" name="address" autocapitalize="none" maxlength="45" spellcheck="false"
        placeholder="192.0.2.10" aria-describedby="record-error" aria-invalid={app.editor?.issues.address ? 'true' : undefined}
        required value={app.editor?.address} oninput={event => editField('address', event.currentTarget.value)}
        onblur={() => checkField('address')}>
      <ul class="ui-list ui-list--inset-grouped">
        <li class="ui-list-row">
          <span class="ui-list-content">Every Name Under It</span>
          <ui-switch isOn={app.editor?.subdomains} aria-label="Every Name Under It" data-testid="record-subdomains"
            onvalueChanged={event => editField('subdomains', event.detail.isOn)}></ui-switch>
        </li>
      </ul>
      <p class="ui-sheet-error" id="record-error" role="alert">{editorError() || ''}</p>
      <div class="ui-sheet-actions">
        <button class="ui-action-button" type="button" data-action="cancel" data-testid="cancel-record" onclick={cancelEditor}>Cancel</button>
        <button class="ui-action-button ui-action-button--prominent" type="submit" data-testid="save-record" disabled={!canAdd()}>Add</button>
      </div>
    </form>
  {/if}
</dialog>

<dialog bind:this={discard} class="ui-sheet" id="discard-popup" aria-labelledby="discard-title"
  oncancel={event => { event.preventDefault(); app.discard = false; }}>
  <h2 id="discard-title">Discard changes?</h2>
  <p class="ui-section-footer">You have unsaved changes.</p>
  <div class="ui-sheet-actions">
    <button class="ui-action-button ui-action-button--danger" type="button" data-action="discard" data-testid="discard-changes"
      onclick={discardEditor}>Discard Changes</button>
    <!-- svelte-ignore a11y_autofocus (keeping the draft is the safe choice) -->
    <button class="ui-action-button" type="button" data-action="keep" data-testid="keep-editing" autofocus
      onclick={() => { app.discard = false; }}>Keep Editing</button>
  </div>
</dialog>
