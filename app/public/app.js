import { app, api, action, barButton, closePanel, drawDrawer, escape, icon, notify,
  paneBar, setAccessCode } from './common.js';

const workspace = document.querySelector('#workspace');
const primary = document.querySelector('#primary');
const detail = document.querySelector('#detail');
const sidebar = document.querySelector('#sidebar');
const feedback = document.querySelector('#feedback');
const popupPage = document.querySelector('#edit-form');
const popup = app.popup.create({ el: '#edit-popup' });

let board;
let screen = 'names';
let selectedKey = '';
let query = '';
let accessError = '';
let lockBusy = false;
let pendingUndo;
let undoTimer;
let retrieving = false;
let editPending = false;

const sections = [['overview', 'Overview', 'dns'], ['names', 'Names', 'record'],
  ['log', 'Log', 'log'], ['settings', 'Settings', 'config']];
const keyOf = (record) => record.name + '|' + record.address;
const current = () => board?.records.find(item => keyOf(item) === selectedKey);

function announce(message) { feedback.textContent = message; }
function controls(title, add = false) {
  const drawer = '<span class="drawer-trigger">' + barButton('DNS navigation', 'sidebar', 'data-action="drawer"') + '</span>';
  return paneBar(title, drawer, add ? barButton('Add Name', 'add', 'data-action="add"') : '');
}

function nav() {
  return '<div class="side-inner"><h1 class="draw-title">DNS</h1><div class="list admin-list"><ul>'
    + sections.map(([id, title, symbol]) => `<li><button class="list-button-reset nav-choice" type="button" data-screen="${id}"
      ${screen === id ? 'aria-current="page"' : ''}><span class="item-content"><span class="item-media">${icon(symbol)}</span>
      <span class="item-inner"><span><span class="item-title">${title}</span>${id === 'overview'
      ? '<span class="item-subtitle">Service unavailable</span>' : ''}</span></span></span></button></li>`).join('')
    + '</ul></div></div>';
}

function banner(reason) {
  return '<div class="preview-banner">' + icon('help')
    + '<div><strong>DNS service unavailable</strong>' + escape(reason || 'An operator-installed adapter is required to answer DNS queries.') + '</div></div>';
}

function accessView() {
  return controls('') + `<div class="admin-content"><div class="workspace-inner">
    <h1 class="view-title">Names</h1>
    <form id="unlock-form" class="access-block">
      <p>Unlock the names and settings on this deployment.</p>
      <label for="access-code">Application access code</label>
      <input id="access-code" type="password" required pattern="[0-9a-fA-F]{64}" autocomplete="off" spellcheck="false">
      <button class="button button-fill" type="submit"${lockBusy ? ' disabled' : ''}>Unlock</button>
      <p class="access-error" role="alert">${escape(accessError)}</p>
    </form>
  </div></div>`;
}

function namesView() {
  return controls('', true) + `<div class="admin-content"><div class="workspace-inner">
    <h1 class="view-title">Names</h1>
    <p id="names-count" class="subtext" aria-live="polite"></p>
    <form class="searchbar admin-search" role="search">
      <div class="searchbar-inner"><div class="searchbar-input-wrap">
        <input aria-label="Search names" type="search" placeholder="Search names" value="${escape(query)}">
        <i class="searchbar-icon" aria-hidden="true"></i>
        <button class="input-clear-button sr-only" type="button" data-action="clear">Clear search</button>
      </div></div>
    </form>
    <div id="undo-area"></div><div id="name-rows"></div></div></div>`;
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
  rows.innerHTML = found.length ? '<div class="list media-list admin-list"><ul>'
    + found.map(row => `<li><button type="button" class="list-button-reset record-choice" data-record="${escape(keyOf(row))}"
      ${keyOf(row) === selectedKey ? 'aria-current="true"' : ''}>
      <span class="item-content"><span class="item-media"><span class="admin-icon">${icon('record')}</span></span>
      <span class="item-inner"><span class="item-title-row"><span class="item-title">${escape(row.name)}</span></span>
      <span class="item-subtitle mono">${escape(row.address)}</span>
      ${row.subdomains ? '<span class="item-subtitle">Also *.' + escape(row.name) + '</span>' : ''}</span></span>
      </button></li>`).join('') + '</ul></div>'
    : '<section class="notice-state"><span class="admin-icon hero-icon">' + icon('record') + '</span><h2>'
      + (phrase ? 'No matching names' : 'No names') + '</h2><p>'
      + (phrase ? 'Nothing matches “' + escape(query.trim()) + '”.' : 'Add a name and address for a device.') + '</p></section>';
  const undo = document.querySelector('#undo-area');
  undo.innerHTML = pendingUndo ? `<div class="preview-banner undo"><span>Deleted ${escape(pendingUndo.name)} at
      ${escape(pendingUndo.address)}</span><button class="button button-tinted" type="button" data-action="undo">Undo</button></div>` : '';
}

function detailView(record) {
  const header = paneBar('', '<span class="detail-back">' + barButton('Names', 'back', 'data-action="back"') + '</span>');
  if (!record) return header + '<div class="admin-content"><section class="notice-state"><h2>Select a name</h2><p>Choose a name to see the addresses it answers for.</p></section></div>';
  const same = board.records.filter(item => item.name === record.name && keyOf(item) !== keyOf(record));
  const answers = [record.name, ...(record.subdomains ? ['*.' + record.name] : [])];
  return header + `<div class="admin-content"><div class="detail-inner">
    <div class="admin-icon hero-icon">${icon('record')}</div>
    <h2 class="detail-title">${escape(record.name)}</h2><p class="subtext">Address record</p>
    <h3 class="section-title">Answers for</h3><div class="card fields-card"><div class="card-content card-content-padding">
      ${answers.map(name => `<div class="field-row"><div><div class="field-label">${escape(name)}</div>
      <p class="field-value mono">${escape(record.address)}</p></div></div>`).join('')}
    </div></div>
    ${same.length ? '<h3 class="section-title">Other addresses</h3><div class="card fields-card"><div class="card-content card-content-padding">'
      + same.map(item => '<button type="button" class="record-answer mono" data-record="' + escape(keyOf(item)) + '">' + escape(item.address) + '</button>').join('') + '</div></div>' : ''}
    <div class="action-row"><span class="danger-action">${action(same.length ? 'Delete This Address' : 'Delete Name', 'trash', 'data-action="delete"')}</span></div>
    <p class="subtext">To change this address, delete the record and add it again.</p>
  </div></div>`;
}

function settingsView() {
  const fields = [['port', 'Port', board.settings.port], ['upstream', 'Upstream Servers', board.settings.upstream]];
  return controls('') + `<div class="admin-content"><div class="workspace-inner settings"><h1 class="view-title">Settings</h1>
    ${banner(board.server.problem)}
    ${fields.map(([name, label, value]) => `<form class="setting-form" data-setting="${name}">
      <div class="list list-strong list-inset"><ul><li class="item-content item-input"><div class="item-inner">
        <label class="item-title item-label" for="setting-${name}">${label}</label>
        <div class="item-input-wrap"><input id="setting-${name}" name="value" value="${escape(value)}"
          ${name === 'port' ? 'inputmode="numeric"' : 'maxlength="400"'}></div>
      </div></li></ul></div>
      ${name === 'upstream' ? '<p class="subtext">An empty list means only your own names are answered.</p>' : ''}
      <div class="button-pair"><button type="submit" class="button button-fill" disabled>Save</button>
      <button type="reset" class="button button-tinted">Revert</button></div><p class="form-error" role="alert"></p>
    </form>`).join('')}
    <div class="list list-strong list-inset"><ul><li class="item-content"><div class="item-inner">
      <span>Log Every Question</span><label class="toggle toggle-init"><input aria-label="Log Every Question" type="checkbox"
      id="log-every" ${board.settings.log_every ? 'checked' : ''}><i class="toggle-icon"></i></label></div></li></ul></div>
  </div></div>`;
}

function otherView() {
  if (screen === 'settings') return settingsView();
  const title = screen === 'overview' ? 'Overview' : 'Log';
  return controls('') + `<div class="admin-content"><div class="workspace-inner"><h1 class="view-title">${title}</h1>
    ${banner(board.server.problem)}${screen === 'overview'
    ? '<div class="list list-strong list-inset"><ul><li class="item-content"><div class="item-inner">DNS Server<label class="toggle"><input type="checkbox" disabled aria-label="DNS server unavailable"><i class="toggle-icon"></i></label></div></li></ul></div>'
    : '<p class="subtext">There is no server log until a DNS service is connected.</p>'}
  </div></div>`;
}

function render() {
  const navigation = nav();
  sidebar.innerHTML = navigation;
  drawDrawer(navigation);
  workspace.classList.toggle('detail-open', !!(board && screen === 'names' && current()));
  primary.innerHTML = board ? (screen === 'names' ? namesView() : otherView()) : accessView();
  detail.innerHTML = board && screen === 'names' ? detailView(current()) : '<div class="detail-inner">' + banner(board?.server.problem) + '</div>';
  renderNames();
}

async function load(quiet = false) {
  if (retrieving) return;
  retrieving = true;
  try {
    const result = await api('board');
    const changed = JSON.stringify(result) !== JSON.stringify(board);
    board = result;
    accessError = '';
    if (selectedKey && !current()) selectedKey = '';
    if (!quiet || (changed && screen === 'names' && !primary.querySelector('input:focus'))) render();
  } catch (error) {
    if (!quiet || error.status === 401) {
      board = undefined;
      accessError = error.message;
      render();
    }
  } finally { retrieving = false; }
}

function recordPopup() {
  if (!board) return;
  popupPage.innerHTML = paneBar('Add Name', barButton('Cancel', 'close', 'data-action="cancel"')) + `
    <div class="page-content form-popup-inner"><form id="record-form">
      <div class="list list-strong list-inset"><ul>
        <li class="item-content item-input"><div class="item-inner"><label class="item-title item-label" for="record-name">Name</label>
        <div class="item-input-wrap"><input id="record-name" name="name" autocapitalize="none" maxlength="254" required></div></div></li>
        <li class="item-content item-input"><div class="item-inner"><label class="item-title item-label" for="record-address">Address</label>
        <div class="item-input-wrap"><input id="record-address" name="address" autocapitalize="none" maxlength="45" required></div></div></li>
        <li class="item-content"><div class="item-inner">Every Name Under It<label class="toggle toggle-init">
        <input type="checkbox" name="subdomains" aria-label="Every Name Under It"><i class="toggle-icon"></i></label></div></li>
      </ul></div><p class="form-error" role="alert"></p><button class="button button-fill" type="submit">Add</button>
    </form></div>`;
  popup.open();
  popupPage.querySelector('input')?.focus();
}

async function removeRecord() {
  const row = current();
  if (!row || editPending) return;
  editPending = true;
  try {
    const params = new URLSearchParams({ name: row.name, address: row.address });
    await api('records?' + params, { method: 'DELETE' });
    pendingUndo = row;
    clearTimeout(undoTimer);
    undoTimer = setTimeout(() => { pendingUndo = undefined; renderNames(); }, 8500);
    selectedKey = '';
    announce('Name deleted. Undo is available.');
    await load();
  } catch (error) { notify(error.message); }
  finally { editPending = false; }
}

async function undoRemoval() {
  if (!pendingUndo || editPending) return;
  editPending = true;
  const row = pendingUndo;
  try {
    try {
      await api('records', { method: 'POST', body: JSON.stringify(row) });
    } catch (error) {
      if (error.status !== 409 || !error.message.includes('already held')) throw error;
    }
    pendingUndo = undefined;
    query = '';
    selectedKey = keyOf(row);
    announce('Name restored.');
    await load();
  } catch (error) { notify(error.message); }
  finally { editPending = false; }
}

document.querySelector('#app').addEventListener('click', event => {
  const target = event.target.closest('button');
  if (!target) return;
  if (target.dataset.screen) {
    if (!board) return;
    screen = target.dataset.screen;
    selectedKey = '';
    closePanel();
    render();
    return;
  }
  if (target.dataset.record) {
    selectedKey = target.dataset.record;
    render();
    return;
  }
  switch (target.dataset.action) {
    case 'drawer': app.panel.open('left'); break;
    case 'back': selectedKey = ''; render(); break;
    case 'add': recordPopup(); break;
    case 'cancel': popup.close(); break;
    case 'delete': removeRecord(); break;
    case 'undo': undoRemoval(); break;
    case 'clear': query = ''; render(); break;
  }
});

document.addEventListener('input', event => {
  if (event.target.type === 'search') {
    query = event.target.value;
    renderNames();
  }
  const settings = event.target.closest('.setting-form');
  if (settings) settings.querySelector('[type=submit]').disabled = event.target.value === event.target.defaultValue;
});
document.addEventListener('reset', event => {
  if (event.target.matches('.setting-form')) event.target.querySelector('[type=submit]').disabled = true;
});
document.addEventListener('change', async event => {
  if (event.target.id !== 'log-every') return;
  const control = event.target;
  try {
    board = await api('settings/log_every', { method: 'PUT', body: JSON.stringify({ value: control.checked }) });
    announce('Logging preference saved.');
  } catch (error) { control.checked = !control.checked; notify(error.message); }
});
document.addEventListener('keydown', event => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z' && pendingUndo
    && !event.target.closest('input,textarea,[contenteditable]')) {
    event.preventDefault();
    undoRemoval();
  }
});

document.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.target;
  if (form.id === 'unlock-form') {
    if (lockBusy) return;
    lockBusy = true;
    setAccessCode(form.querySelector('input').value.toLowerCase());
    form.reset();
    await load();
    lockBusy = false;
    if (!board) render();
    return;
  }
  if (form.id !== 'record-form' && !form.matches('.setting-form')) return;
  if (editPending) return;
  editPending = true;
  const fields = new FormData(form);
  const errorNode = form.querySelector('.form-error');
  try {
    if (form.id === 'record-form') {
      const record = await api('records', { method: 'POST', body: JSON.stringify({
        name: fields.get('name'), address: fields.get('address'), subdomains: fields.has('subdomains'),
      }) });
      selectedKey = keyOf(record);
      query = '';
      popup.close();
      announce('Name added.');
      await load();
    } else {
      board = await api('settings/' + form.dataset.setting, {
        method: 'PUT', body: JSON.stringify({ value: fields.get('value') }),
      });
      render();
      announce('Setting saved.');
    }
  } catch (error) { errorNode.textContent = error.message; }
  finally { editPending = false; }
});

setInterval(() => { if (board && !document.hidden && !editPending) load(true); }, 1500);
render();
load();
