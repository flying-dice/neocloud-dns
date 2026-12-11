import { observeWorkspaceBreakpointFocus } from './uikit.js';
import { api, escape, icon } from './common.js';

const workspace = document.querySelector('#workspace');
const sidebar = document.querySelector('#sidebar');
const primary = document.querySelector('#primary');
const detail = document.querySelector('#detail');
const editor = document.querySelector('#edit-popup');
const discard = document.querySelector('#discard-popup');
const feedback = document.querySelector('#feedback');

const sections = [
  ['overview', 'Overview', 'overview'], ['names', 'Names', 'dns'],
  ['log', 'Log', 'log'], ['settings', 'Settings', 'config'],
];
const compact = matchMedia('(width < 700px)');
const wide = matchMedia('(width >= 900px)');
const settingDrafts = new Map();
let board;
let boardProblem = '';
let session = 0;
let section = 'names';
let selected = '';
let query = '';
let busy = false;
let polling = false;
let undo;
let undoTimer;
let feedbackTimer;

const keyOf = ({ name, address }) => name + '|' + address;
const current = () => board?.records.find(row => keyOf(row) === selected);
const button = (action, label, glyph, testId = action, placement = '') =>
  `<button class="ui-toolbar-icon ui-toolbar-icon--glass ${placement}" type="button" data-action="${action}" data-testid="${testId}" aria-label="${label}" title="${label}"
    ${action === 'drawer' ? 'aria-controls="sidebar" aria-expanded="false"' : ''}>${icon(glyph)}</button>`;

function announce(message) {
  clearTimeout(feedbackTimer);
  feedback.hidden = false;
  feedback.textContent = message;
  feedbackTimer = setTimeout(() => { feedback.hidden = true; }, 3500);
}

function nav() {
  return `<header class="sidebar-heading"><h2 tabindex="-1">DNS</h2>
    ${button('close-drawer', 'Back to DNS', 'back', 'sidebar-close', 'ui-workspace-primary-back ui-workspace-compact-toggle')}</header>
    <nav aria-label="Sections">${sections.map(([id, title, glyph]) =>
      `<button type="button" class="ui-list-row ui-list-row--sidebar" data-screen="${id}" data-testid="nav-${id}" ${id === section ? 'aria-current="page"' : ''}>
        ${icon(glyph)}<span>${title}${id === 'overview' ? '<small class="service-state">Service unavailable</small>' : ''}</span>
      </button>`).join('')}</nav>`;
}

function setNavigation(open, moveFocus = true) {
  open = open && !wide.matches;
  workspace.classList.toggle('show-primary', open);
  const toggle = primary.querySelector('[data-action="drawer"]');
  toggle?.setAttribute('aria-expanded', String(open));
  primary.inert = detail.inert = open;
  sidebar.inert = !open && !wide.matches;
  if (moveFocus) (open ? sidebar.querySelector('[aria-current]') : navigationReturnTarget())?.focus();
}

function navigationReturnTarget() {
  if (compact.matches && current()) return detail.querySelector('h2');
  return primary.querySelector('[data-action="drawer"]');
}

function toolbar(add = false) {
  return `<header class="toolbar">${button('drawer', 'DNS navigation', 'back', 'sidebar-toggle', 'ui-workspace-toggle')}
    <div class="toolbar-actions">
    ${add ? button('add', 'Add Name', 'add', 'add-name') : ''}</div></header>`;
}

function accessView() {
  primary.innerHTML = `<section class="access"><h1>DNS</h1><p role="status">${escape(boardProblem || 'Loading names…')}</p>
    ${boardProblem ? '<button type="button" class="button" data-action="retry-board">Retry</button>' : ''}</section>`;
}

function namesView() {
  return toolbar(true) + `<div class="pane">
    <h1 tabindex="-1">Names</h1><p id="names-count" class="muted" aria-live="polite" data-testid="names-count"></p>
    <form class="search" role="search">
      <span class="search-icon">${icon('search')}</span>
      <input id="search" data-testid="search-names" aria-label="Search names" type="search" placeholder="Search names" value="${escape(query)}">
      <button class="ui-toolbar-icon" type="button" aria-label="Clear search" data-action="clear" data-testid="clear-search" hidden>${icon('close')}</button>
    </form>
    <div id="undo-area"></div><div id="name-rows" data-testid="name-rows"></div></div>`;
}

function renderNames() {
  const count = document.querySelector('#names-count');
  if (!count || !board) return;
  const phrase = query.trim().toLowerCase();
  const found = board.records.filter(row => !phrase || row.name.includes(phrase) || row.address.toLowerCase().includes(phrase));
  const names = new Set(found.map(row => row.name)).size;
  count.textContent = names + (names === 1 ? ' name, ' : ' names, ')
    + found.length + (found.length === 1 ? ' address' : ' addresses');
  const rows = document.querySelector('#name-rows');
  rows.innerHTML = found.length ? '<ul class="records ui-list ui-list--spaced">' + found.map(row => `<li data-testid="name-record-${escape(keyOf(row))}">
    <button type="button" tabindex="0" class="record-choice ui-list-row ui-list-row--sidebar" data-testid="record-row" data-record="${escape(keyOf(row))}"
      ${keyOf(row) === selected ? 'aria-current="true"' : ''}>
      <span class="glyph">${icon(row.subdomains ? 'dns' : 'record')}</span>
      <span class="record-label"><strong>${escape(row.name)}</strong><span class="mono">${escape(row.address)}</span>
        ${row.subdomains ? '<span>Also *.' + escape(row.name) + '</span>' : ''}</span>
      <span class="row-chevron">${icon('forward')}</span>
    </button></li>`).join('') + '</ul>'
    : `<section class="empty"><h2>${phrase ? 'No matching names' : 'No names'}</h2>
      <p>${phrase ? 'Nothing matches “' + escape(query.trim()) + '”.' : 'Add a name and address for a device.'}</p>
      ${phrase ? '' : '<button type="button" class="button" data-action="add">Add Name</button>'}</section>`;
  document.querySelector('[data-action="clear"]').hidden = query === '';
  document.querySelector('#undo-area').innerHTML = undo
    ? `<div class="notice undo"><span>Deleted ${escape(undo.name)} at ${escape(undo.address)}</span>
      <button class="button" type="button" data-action="undo" data-testid="undo-delete">Undo</button></div>` : '';
}

function renderDetail() {
  const row = current();
  workspace.classList.toggle('show-detail', Boolean(row));
  detail.hidden = section !== 'names';
  if (detail.hidden) { detail.replaceChildren(); return; }
  if (!row) {
    detail.innerHTML = '<div class="empty"><h2>Select a name</h2><p>Choose a name to see its addresses.</p></div>';
    return;
  }
  const others = board.records.filter(item => item.name === row.name && keyOf(item) !== keyOf(row));
  const answers = [row.name, ...(row.subdomains ? ['*.' + row.name] : [])];
  detail.innerHTML = `<header class="toolbar detail-back ui-workspace-detail-back">${button('back', 'Names', 'back', 'back-to-names')}</header>
    <div class="detail-pane" data-testid="record-detail">
      <span class="glyph hero">${icon(row.subdomains ? 'dns' : 'record')}</span>
      <h2 tabindex="-1" data-testid="record-title">${escape(row.name)}</h2><p class="muted">Address record</p>
      <h3>Answers for</h3><dl class="card" data-testid="record-answers">${answers.map(name => `<div>
        <dt>${escape(name)}</dt><dd class="mono muted">${escape(row.address)}</dd></div>`).join('')}</dl>
      ${others.length ? '<h3 data-testid="other-addresses-heading">Other addresses</h3><div class="card">' + others.map(item =>
        `<button type="button" class="other-address mono" data-testid="other-address-${escape(keyOf(item))}" data-record="${escape(keyOf(item))}">
          ${escape(item.address)}${icon('forward')}</button>`).join('') + '</div>' : ''}
      <button type="button" class="button danger delete" data-action="delete" data-testid="delete-record">
        ${icon('trash')}${others.length ? 'Delete This Address' : 'Delete Name'}</button>
      <p class="muted advice">To change this address, delete the record and add it again.</p>
    </div>`;
}

const banner = () => `<div class="notice service-notice" data-testid="service-status">${icon('help')}
  <div><strong>DNS service unavailable</strong><p>${escape(board.server.problem)}</p></div></div>`;

function settingField(key, label, attrs) {
  const draft = settingDrafts.get(key);
  const value = draft?.value ?? board.settings[key];
  const error = draft?.error ?? '';
  return `<form class="setting-form card" data-setting="${key}" novalidate>
    <label for="setting-${key}">${label}</label>
    <input id="setting-${key}" data-testid="setting-${key}" name="value" value="${escape(value)}" ${attrs} aria-describedby="${key}-error">
    ${key === 'upstream' ? '<p class="muted">With an empty list, the service answers only your saved names once connected.</p>' : ''}
    <p id="${key}-error" class="error form-error" role="alert">${escape(error)}</p>
    <div class="actions"><button class="button primary" type="submit">Save</button>
    <button class="button" type="reset">Revert</button></div>
  </form>`;
}

function settingsView() {
  return toolbar() + `<div class="pane settings">
    <h1 tabindex="-1">Settings</h1>${banner()}
    ${settingField('port', 'Port', 'inputmode="numeric"')}
    ${settingField('upstream', 'Upstream Servers', 'maxlength="400" spellcheck="false"')}
    <label class="card toggle-row">Log Every Question<input id="log-every" data-testid="log-every" type="checkbox"
      role="switch" ${board.settings.log_every ? 'checked' : ''}></label>
  </div>`;
}

function render() {
  sidebar.hidden = !board;
  workspace.classList.toggle('ui-workspace--hide-primary', !board);
  workspace.classList.toggle('ui-workspace--no-detail', !board || section !== 'names');
  if (!board) { accessView(); return; }
  sidebar.innerHTML = nav();
  if (section === 'names') primary.innerHTML = namesView();
  else if (section === 'settings') primary.innerHTML = settingsView();
  else primary.innerHTML = toolbar() + `<div class="pane">
    <h1 tabindex="-1">${section === 'overview' ? 'Overview' : 'Log'}</h1>${banner()}
    <p class="muted">${section === 'overview'
      ? 'Names and settings are saved here and can be edited while the service is unavailable.'
      : 'Server log entries will appear once a DNS service is connected.'}</p></div>`;
  primary.querySelectorAll('.setting-form').forEach(updateSetting);
  renderNames();
  renderDetail();
  setNavigation(false, false);
}

function clearBoard(message) {
  boardProblem = message;
  session += 1;
  board = undefined;
  section = 'names';
  selected = '';
  query = '';
  undo = undefined;
  settingDrafts.clear();
  clearTimeout(undoTimer);
  clearTimeout(feedbackTimer);
  feedback.hidden = true;
  feedback.replaceChildren();
  setNavigation(false, false);
  for (const dialog of [discard, editor]) dialog.close();
  for (const node of [sidebar, detail, editor]) node.replaceChildren();
  detail.hidden = true;
  workspace.classList.remove('show-detail');
  render();
}

function openEditor() {
  editor.innerHTML = `<h2 id="edit-title">Add Name</h2>
    <form id="record-form" data-testid="record-form" novalidate>
      <label for="record-name">Name</label>
      <input id="record-name" data-testid="record-name" name="name" autocapitalize="none" maxlength="254" aria-describedby="record-error" required autofocus>
      <label for="record-address">Address</label>
      <input id="record-address" data-testid="record-address" name="address" autocapitalize="none" maxlength="45" aria-describedby="record-error" required>
      <label class="toggle-row">Every Name Under It<input type="checkbox" name="subdomains" role="switch"></label>
      <p class="error form-error" id="record-error" role="alert"></p>
      <div class="actions ui-sheet-actions"><button class="button" type="button" data-action="cancel" data-testid="cancel-record">Cancel</button>
      <button class="button primary" type="submit" data-testid="save-record" disabled>Add</button></div>
    </form>`;
  editor.showModal();
}

function cancelEditor() {
  if (busy) return;
  const fields = new FormData(editor.querySelector('form'));
  if (fields.get('name') || fields.get('address') || fields.has('subdomains')) {
    discard.showModal();
  } else {
    editor.close();
  }
}

function recordFields(form) {
  return { name: form.elements.name.value, address: form.elements.address.value, subdomains: form.elements.subdomains.checked };
}

function addressKey(input) {
  const address = input.trim();
  if (address.includes(':')) {
    if (!/^[\da-f:.]{1,45}$/i.test(address)) return '';
    const dotted = address.includes('.') && address.split(':').at(-1);
    if (dotted && !addressKey(dotted)) return '';
    try { return new URL('http://[' + address + ']/').hostname; }
    catch { return ''; }
  }
  const octets = address.split('.');
  return octets.length === 4 && octets.every(octet =>
    /^(0|[1-9]\d{0,2})$/.test(octet) && Number(octet) <= 255) ? address : '';
}

function recordIssue(field, value) {
  const text = value.trim();
  if (field === 'address') {
    return addressKey(text) ? '' : 'Not an IP address, like 192.0.2.10 or 2001:db8::10.';
  }
  const name = text.replace(/\.$/, '');
  if (name.includes(':') || addressKey(name)) return 'Put the IP address in Address.';
  const labels = name.split('.');
  return name.length <= 253 && labels.every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))
    ? '' : 'Only letters, digits, hyphens and dots, like nas.example.test.';
}

function settingIssue(field, value) {
  if (field === 'port') {
    const port = value.trim();
    return /^\d+$/.test(port) && Number(port) >= 1 && Number(port) <= 65535 ? '' : 'A number from 1 to 65535.';
  }
  const addresses = new Set();
  for (const entry of value.split(/[,\s]+/).filter(Boolean)) {
    const canonical = addressKey(entry);
    if (!canonical) return 'Not an IP address: ' + entry + '.';
    addresses.add(canonical);
    if (addresses.size > 8) return 'Use at most 8 upstream servers.';
  }
  return '';
}

function updateRecord(form) {
  const { name, address } = recordFields(form);
  const invalid = form.querySelector('[aria-invalid="true"]');
  form.querySelector('[type=submit]').disabled = busy || !name.trim() || !address.trim() || Boolean(invalid);
}

function updateSetting(form) {
  const { setting } = form.dataset;
  const value = form.elements.value.value;
  const dirty = value !== String(board.settings[setting]);
  form.querySelector('[type=submit]').disabled = busy || !dirty || Boolean(settingIssue(setting, value));
  form.querySelector('[type=reset]').disabled = busy || !dirty;
}

function checkRecordField(input) {
  const issue = input.value.trim() ? recordIssue(input.name, input.value) : '';
  input.setAttribute('aria-invalid', String(Boolean(issue)));
  input.dataset.issue = issue;
  recordErrors(input.form);
  return issue;
}

function recordErrors(form) {
  form.querySelector('.form-error').textContent =
    form.elements.name.dataset.issue || form.elements.address.dataset.issue || form.dataset.refusal || '';
}

function checkSettingField(form) {
  const { setting } = form.dataset;
  const input = form.elements.value;
  const error = settingIssue(setting, input.value);
  input.setAttribute('aria-invalid', String(Boolean(error)));
  form.querySelector('.form-error').textContent = error;
  settingDrafts.set(setting, { value: input.value, error });
  return error;
}

function setBusy(value) {
  busy = value;
  primary.querySelectorAll('.setting-form').forEach(updateSetting);
  const form = editor.querySelector('form');
  if (form) updateRecord(form);
}

function routeFailure(error) {
  if (error.status === 401) clearBoard(error.message);
  else announce(error.message);
}

async function refresh(quiet = false) {
  if (polling) return;
  polling = true;
  const requested = session;
  const previous = board;
  try {
    const result = await api('board');
    if (requested !== session || (quiet && (busy || board !== previous))) return;
    board = result;
    if (section !== 'names') return;
    if (JSON.stringify(previous?.records) === JSON.stringify(result.records) && quiet) return;
    const active = document.activeElement;
    const focusedKey = active?.dataset.record;
    const hadDetailFocus = detail.contains(active);
    if (selected && !current()) selected = '';
    renderNames();
    renderDetail();
    if (focusedKey || hadDetailFocus) {
      const focusedPane = hadDetailFocus ? detail : primary;
      const row = [...focusedPane.querySelectorAll('[data-record]')].find(item => item.dataset.record === focusedKey);
      (row ?? (selected && (hadDetailFocus || compact.matches) ? detail.querySelector('h2') : primary.querySelector('h1')))?.focus();
    }
  } catch (error) {
    if (requested === session && (!quiet || error.status === 401)) routeFailure(error);
  } finally {
    polling = false;
  }
}

async function mutateRecord(action, row) {
  if (!row || busy) return;
  setBusy(true);
  const requested = session;
  try {
    if (action === 'delete') {
      const params = new URLSearchParams({ name: row.name, address: row.address });
      await api('records?' + params, { method: 'DELETE' });
      if (requested !== session) return;
      board.records = board.records.filter(item => keyOf(item) !== keyOf(row));
      undo = row;
      clearTimeout(undoTimer);
      undoTimer = setTimeout(() => { undo = undefined; renderNames(); }, 8500);
      selected = '';
      renderNames();
      renderDetail();
      (primary.querySelector('[data-action="undo"]') ?? primary.querySelector('h1')).focus();
      announce('Name deleted. Undo is available.');
    } else {
      try {
        await api('records', { method: 'POST', body: JSON.stringify(row) });
      } catch (error) {
        if (error.status !== 409 || !error.message.includes('already held')) throw error;
      }
      if (requested !== session) return;
      undo = undefined;
      query = '';
      primary.querySelector('#search').value = '';
      selected = keyOf(row);
      if (!current()) board.records.push(row);
      renderNames();
      renderDetail();
      detail.querySelector('h2').focus();
      announce('Name restored.');
    }
  } catch (error) { if (requested === session) routeFailure(error); }
  finally { setBusy(false); }
  if (requested === session && board) refresh();
}

document.addEventListener('click', event => {
  const target = event.target.closest('button');
  if (target?.dataset.action === 'retry-board') { openBoard(); return; }
  if (!target || !board) return;
  if (target.dataset.screen) {
    if (busy) return;
    section = target.dataset.screen;
    selected = '';
    render();
    primary.querySelector('h1').focus();
    return;
  }
  if (target.dataset.record) {
    selected = target.dataset.record;
    renderNames();
    renderDetail();
    detail.querySelector('h2').focus();
    return;
  }
  switch (target.dataset.action) {
    case 'drawer': setNavigation(true); break;
    case 'close-drawer': setNavigation(false); break;
    case 'back': {
      const key = selected;
      selected = '';
      renderNames();
      renderDetail();
      ([...primary.querySelectorAll('[data-record]')].find(row => row.dataset.record === key)
        ?? primary.querySelector('h1')).focus();
      break;
    }
    case 'add': openEditor(); break;
    case 'cancel': cancelEditor(); break;
    case 'keep': discard.close(); break;
    case 'discard': discard.close(); editor.close(); break;
    case 'delete': mutateRecord('delete', current()); break;
    case 'undo': mutateRecord('undo', undo); break;
    case 'clear': {
      const search = primary.querySelector('#search');
      query = search.value = '';
      renderNames();
      search.focus();
      break;
    }
  }
});

editor.addEventListener('cancel', event => { event.preventDefault(); cancelEditor(); });
editor.addEventListener('close', () => { if (!editor.open) editor.replaceChildren(); });

document.addEventListener('input', event => {
  const input = event.target;
  if (input.id === 'search') {
    query = input.value;
    renderNames();
  }
  const form = input.form;
  if (form?.id === 'record-form') {
    input.removeAttribute('aria-invalid');
    delete input.dataset.issue;
    delete form.dataset.refusal;
    recordErrors(form);
    updateRecord(form);
  }
  if (form?.matches('.setting-form')) {
    input.removeAttribute('aria-invalid');
    settingDrafts.set(form.dataset.setting, { value: input.value });
    form.querySelector('.form-error').textContent = '';
    updateSetting(form);
  }
});

document.addEventListener('focusout', event => {
  const input = event.target;
  const form = input.form;
  if (form?.id === 'record-form' && ['name', 'address'].includes(input.name)) {
    checkRecordField(input);
    updateRecord(form);
  }
  if (form?.matches('.setting-form') && input.name === 'value') {
    checkSettingField(form);
    updateSetting(form);
  }
});

document.addEventListener('reset', event => {
  const form = event.target;
  if (!form.matches('.setting-form')) return;
  event.preventDefault();
  const { setting } = form.dataset;
  settingDrafts.delete(setting);
  form.elements.value.value = board.settings[setting];
  form.elements.value.removeAttribute('aria-invalid');
  form.querySelector('.form-error').textContent = '';
  updateSetting(form);
});

document.addEventListener('change', async event => {
  const control = event.target;
  if (control.id !== 'log-every') return;
  if (busy) { control.checked = board.settings.log_every; return; }
  setBusy(true);
  control.disabled = true;
  try {
    board = await api('settings/log_every', { method: 'PUT', body: JSON.stringify({ value: control.checked }) });
    control.checked = board.settings.log_every;
    announce('Logging preference saved.');
  } catch (error) {
    control.checked = board.settings.log_every;
    routeFailure(error);
  } finally {
    control.disabled = false;
    setBusy(false);
  }
});

document.querySelector('#scrim').addEventListener('click', () => setNavigation(false));
observeWorkspaceBreakpointFocus(workspace, {
  breakpoints: [wide, compact],
  onChange(breakpoint) {
    if (breakpoint === wide) setNavigation(false, false);
  },
  fallback(previousFocus) {
    if (previousFocus.matches('[data-action="back"]')) return detail.querySelector('h2');
    if (wide.matches) return sidebar.querySelector('h2');
    return navigationReturnTarget();
  },
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && workspace.classList.contains('show-primary')) {
    setNavigation(false);
    return;
  }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z' && undo && !editor.open && section === 'names'
    && !event.target.closest('input,textarea,[contenteditable]')) {
    event.preventDefault();
    mutateRecord('undo', undo);
  }
});

document.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.target;
  if (busy || form.matches('.search')) return;
  const adding = form.id === 'record-form';
  if (!adding && !form.matches('.setting-form')) return;
  const { setting } = form.dataset;
  if (adding) {
    const issues = [form.elements.name, form.elements.address].map(checkRecordField);
    updateRecord(form);
    if (issues.some(Boolean) || !form.checkValidity()) return;
  } else if (checkSettingField(form)) return;
  setBusy(true);
  try {
    if (adding) {
      const row = await api('records', { method: 'POST', body: JSON.stringify(recordFields(form)) });
      board.records.push(row);
      selected = keyOf(row);
      query = '';
      primary.querySelector('#search').value = '';
      editor.close();
      renderNames();
      renderDetail();
      detail.querySelector('h2').focus();
      announce('Name added.');
    } else {
      board = await api('settings/' + setting, {
        method: 'PUT', body: JSON.stringify({ value: form.elements.value.value }),
      });
      settingDrafts.delete(setting);
      form.elements.value.value = board.settings[setting];
      form.querySelector('.form-error').textContent = '';
      announce('Setting saved.');
    }
  } catch (error) {
    if (error.status === 401) clearBoard(error.message);
    else {
      if (setting) settingDrafts.set(setting, { value: form.elements.value.value, error: error.message });
      else form.dataset.refusal = error.message;
      form.querySelector('.form-error').textContent = error.message;
    }
  } finally { setBusy(false); }
  if (adding && board) refresh();
});

setInterval(() => { if (board && !document.hidden && !busy && section === 'names') refresh(true); }, 1400);
async function openBoard() {
  boardProblem = '';
  render();
  try {
    board = await api('board');
  } catch (error) {
    boardProblem = error.message;
  }
  render();
}
openBoard();
