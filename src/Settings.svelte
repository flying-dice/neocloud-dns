<script>
  import DockerForm from './DockerForm.svelte';
  import PaneHeader from './PaneHeader.svelte';
  import { app, checkSetting, editSetting, offered, revertSetting, saveSetting, setLogging, settingDirty, settingValue } from './dns.svelte.js';
  import { dockerLabel, settingIssue } from './dns.js';

  const fields = [
    { key: 'port', title: 'Port', keyboard: 'numberPad', maxlength: 5,
      hint: () => 'Other machines ask on port ' + app.board.settings.port + '. Devices on a network normally expect 53.' },
    { key: 'upstream', title: 'Upstream Servers', keyboard: 'URL', maxlength: 400,
      hint: () => 'With an empty list, the service answers only your saved names once connected.' },
  ];
  let server = $derived(app.board.server);
</script>

<PaneHeader title="Settings" />
<div class="ui-workspace-scroll ui-detail-stack page">
  {#each fields as field (field.key)}
    {@const value = settingValue(field.key)}
    {@const error = app.drafts[field.key]?.error ?? ''}
    {@const dirty = settingDirty(field.key)}
    <form class="ui-section" data-setting={field.key} novalidate aria-labelledby={field.key + '-title'}
      onsubmit={event => { event.preventDefault(); void saveSetting(field.key); }}
      onreset={event => { event.preventDefault(); revertSetting(field.key); }}>
      <h2 id={field.key + '-title'} class="ui-section-header">{field.title}</h2>
      <ul class="ui-list ui-list--inset-grouped">
        <li class="ui-list-row">
          <ui-text-field id={'setting-' + field.key} class="field" text={value} accessibility-label={field.title}
            keyboard-type={field.keyboard} maxlength={field.maxlength} autocapitalization-type="none" spell-checking-type="no"
            placeholder={field.key === 'upstream' ? 'None: only your names are answered' : '53'} data-testid={'setting-' + field.key}
            oneditingChanged={event => editSetting(field.key, event.detail.text)}
            oneditingDidEnd={() => checkSetting(field.key)}
            onprimaryActionTriggered={() => saveSetting(field.key)}></ui-text-field>
        </li>
      </ul>
      <p class="ui-section-footer ui-section-footer--error" role="alert" hidden={!error}>{error}</p>
      {#if !error}<p class="ui-section-footer">{field.hint()}</p>{/if}
      <div class="ui-action-bar">
        <button class="ui-action-button ui-action-button--prominent" type="submit"
          disabled={app.busy || !dirty || !!settingIssue(field.key, value)}>Save</button>
        <button class="ui-action-button" type="reset" disabled={app.busy || !dirty}>Revert</button>
      </div>
    </form>
  {/each}
  <section class="ui-section" aria-labelledby="logging-title">
    <h2 id="logging-title" class="ui-section-header">Logging</h2>
    <ul class="ui-list ui-list--inset-grouped">
      <li class="ui-list-row">
        <span class="ui-list-content">Log Every Question</span>
        <ui-switch id="log-every" isOn={app.board.settings.log_every} disabled={app.busy} aria-label="Log Every Question"
          data-testid="log-every" onvalueChanged={event => setLogging(event.currentTarget)}></ui-switch>
      </li>
    </ul>
    <p class="ui-section-footer">With it on, the log lists each question the server was asked and its answer.</p>
  </section>
  {#if offered().has('docker')}
    <section class="ui-section" aria-labelledby="docker-title">
      <h2 id="docker-title" class="ui-section-header">Docker</h2>
      <dl class="ui-list ui-list--inset-grouped" data-testid="docker-engine">
        {#each [['Docker', dockerLabel(server)], ['Version', server.docker?.version || 'Not Available'], ['Image', server.docker?.image || 'Not Available']] as [key, value] (key)}
          <div class="ui-list-row ui-list-row--value"><dt class="ui-list-key">{key}</dt><dd class="ui-list-value">{value}</dd></div>
        {/each}
      </dl>
      <p class="ui-section-footer">The server is dnsmasq, in a container this app makes and keeps. It is removed when the server is turned off, and made again when something here changes.</p>
    </section>
    <DockerForm />
  {/if}
</div>
