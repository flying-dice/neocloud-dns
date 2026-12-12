<script>
  import { app, connectDocker, dockerIssue, editDocker } from './dns.svelte.js';
</script>

<form class="ui-section" aria-labelledby="docker-form-title" novalidate data-testid="docker-form"
  onsubmit={event => { event.preventDefault(); void connectDocker(); }}>
  <h2 id="docker-form-title" class="ui-section-header">Use another Docker</h2>
  <ul class="ui-list ui-list--inset-grouped">
    <li class="ui-list-row">
      <ui-text-field class="field" text={app.docker.value} placeholder="This machine" accessibility-label="Docker address"
        autocapitalization-type="none" spell-checking-type="no" keyboard-type="URL" maxlength="200" data-testid="docker-address"
        oneditingChanged={event => editDocker(event.detail.text)}
        oneditingDidEnd={() => { app.docker.error = dockerIssue(app.docker.value); }}
        onprimaryActionTriggered={connectDocker}></ui-text-field>
    </li>
    <li>
      <button class="ui-list-row ui-toolbar-back" type="submit" disabled={app.busy || !!dockerIssue(app.docker.value)}
        data-testid="docker-connect">Connect</button>
    </li>
  </ul>
  {#if app.docker.error}
    <p class="ui-section-footer ui-section-footer--error" role="alert">{app.docker.error}</p>
  {:else}
    <p class="ui-section-footer">Leave empty to use this machine.</p>
  {/if}
</form>
