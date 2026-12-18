'use strict';

const el = id => document.getElementById(id);
const pretty = v => JSON.stringify(v, null, 2);
const make = (tag, text, cls) => {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = cls;
  return node;
};

function generate() {
  const format = el('lang').value;
  el('feedback').textContent = '';
  try {
    const req = requestFor(JSON.parse(el('json').value), data.input, data.snapshot);
    el('code').textContent = samples(req, data.template)[format];
    el('estimate').replaceChildren('Free tier charge cap ', make('strong', '$' + req.cap, 'cap'),
      ' for up to ' + req.body.maxResults + (req.body.maxResults === 1 ? ' row.' : ' rows.'));
    el('setup').textContent = {
      'packages.py':'Preview with python3 packages.py. Set APIFY_TOKEN locally and add --run for a billable call.',
      'packages.sh':'Set APIFY_TOKEN locally. Running bash packages.sh starts a billable call.',
      'input.json':'Paste into the Actor’s JSON input. This file contains no charge cap. Check your run settings on Apify.'
    }[format];
    if (format === 'input.json') el('estimate').prepend('Scripts only. ');
    el('json').setAttribute('aria-invalid','false');
  } catch (error) {
    el('estimate').textContent = error instanceof SyntaxError ? 'Check the JSON syntax. Use double quotes and no trailing commas.' : error.message;
    el('json').setAttribute('aria-invalid','true');
    el('code').textContent = 'Correct the input to generate code.';
    el('setup').textContent = '';
  }
  const invalid = el('json').getAttribute('aria-invalid') === 'true';
  el('estimate').classList.toggle('invalid', invalid);
  el('copy').disabled = el('save').disabled = invalid;
}

function reset() {
  el('json').value = pretty(requestFor({}, data.input, data.snapshot).body);
  generate();
}

el('input').textContent = pretty(data.input);
el('json').oninput = el('lang').onchange = generate;
el('reset').onclick = reset;
el('save').onclick = () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([el('code').textContent], {type:'text/plain;charset=utf-8'}));
  link.download = el('lang').value;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1500);
};
el('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(el('code').textContent);
    el('feedback').textContent = 'Copied';
  } catch {
    window.getSelection().selectAllChildren(el('code'));
    el('feedback').textContent = 'Selected. Use Copy.';
  }
};

let selected;
function fields() {
  const view = el('view').value;
  const showFields = view === 'fields';
  el('search').hidden = el('fields').hidden = !showFields;
  el('raw').hidden = showFields;
  el('selected').textContent = ({
    row:'Local validation rules for a package row. These types are inferred from the Actor parser.',
    dataset:'The Actor’s dataset columns and display formats.',
    output:'The Actor’s output points to dataset items. The synchronous endpoint returns the rows directly.'
  })[view] || selected.repository + ' / ' + selected.name + ' · ' + (selected.version ?? 'No version');
  if (!showFields) {
    el('raw').textContent = pretty(view === 'raw' ? selected : data[view]);
    el('raw').scrollTop = 0;
    return;
  }
  el('fields').replaceChildren();
  const search = el('search').value.toLowerCase().trim();
  const order = ['version','app_version','signed','signatures','verified_publisher','security_summary',
    ...Object.keys(data.row.properties)];
  for (const key of new Set(order)) {
    if (!key.includes(search)) continue;
    const value = selected[key];
    const type = data.row.properties[key].type;
    const item = make('div','','field');
    const label = make('div',key,'key');
    label.append(make('small',Array.isArray(type) ? type.join(' or ') : type,'type'));
    const display = value === undefined ? 'Absent' : typeof value === 'string' ? value : pretty(value);
    item.append(label,make('div',display,value == null ? 'value missing' : 'value'));
    el('fields').append(item);
  }
  if (!el('fields').childElementCount) el('fields').textContent = 'No matching field. Clear the filter to see all 17.';
}

function compare(rows, sample) {
  inspect(rows, data.row);
  el('problem').textContent = '';
  el('origin').textContent = sample ?
    'Saved nginx results from 18 December 2026. Select a repository to inspect its fields, or load your own export.' :
    'Local dataset with ' + rows.length + (rows.length === 1 ? ' package.' : ' packages.');
  el('restore').hidden = sample;
  el('packages').replaceChildren();
  el('search').value = '';
  el('view').value = 'fields';
  rows.forEach((row,i) => {
    const button = make('button','','package');
    const repo = make('span',row.repository,'repo');
    repo.append(make('small',row.name,'name'));
    button.append(repo,make('span',row.version ?? 'Unknown','version'),make('span',row.app_version ?? 'Unknown','app'));
    button.setAttribute('aria-pressed',String(i === 0));
    button.onclick = () => {
      el('packages').querySelector('[aria-pressed=true]').setAttribute('aria-pressed','false');
      button.setAttribute('aria-pressed','true');
      selected = row;
      if (!['raw','fields'].includes(el('view').value)) el('view').value = 'fields';
      fields();
    };
    el('packages').append(button);
  });
  selected = rows[0];
  fields();
}

el('view').onchange = fields;
el('search').oninput = fields;
el('restore').onclick = () => compare(data.sample,true);
el('import').onclick = () => el('file').click();
el('file').onchange = async () => {
  const file = el('file').files[0];
  if (!file) return;
  try {
    if (file.size > 5 * 1024 * 1024) throw Error('Choose a JSON file up to 5 MiB.');
    const rows = JSON.parse(await file.text());
    if (Array.isArray(rows) && rows.length > 1000) throw Error('Choose a single run of up to 1,000 rows.');
    compare(rows,false);
  } catch (e) {
    el('problem').textContent = e instanceof SyntaxError ? 'Choose a JSON array, not CSV or JSON Lines.' : e.message;
  } finally {
    el('file').value = '';
  }
};
reset();
compare(data.sample,true);
