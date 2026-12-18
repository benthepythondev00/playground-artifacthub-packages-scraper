const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {requestFor, samples, inspect} = require('../request.js');
const schema = require('../schema/input.json');
const row = require('../schema/row.json');
const snapshot = require('../schema/snapshot.json');
const rows = require('../examples/nginx.json');
const make = input => requestFor(input, schema, snapshot);

test('Actor defaults and 512 MB event caps', () => {
  assert.deepEqual(make({}).body, {query:'nginx',maxResults:3});
  assert.equal(make({}).cap,'0.00605');
  assert.equal(make({maxResults:1}).cap,'0.00205');
  assert.equal(make({maxResults:60}).cap,'0.12005');
  assert.equal(schema.properties.maxResults.maximum,1000);
  assert.throws(() => make({maxResults:61}), /Artifact Hub/);
});
test('Reject unsafe or unsupported input', () => {
  for (const value of [0, -1, 3.8, '3', 61, 1000, null, true]) assert.throws(() => make({maxResults:value}));
  for (const query of ['  ', 'a\nb', false, null, '\ud800']) assert.throws(() => make({query}));
  for (const v of [null, [], 0, {token:'bad'}, JSON.parse('{"__proto__":{}}')]) assert.throws(() => make(v));
});
test('No interpolation or HTML execution from query strings', () => {
  const req = make({query:'a"$& $(date) </script> 🔧'});
  const out = samples(req,fs.readFileSync('sample.py.in','utf8'));
  assert.deepEqual(JSON.parse(out['input.json']),req.body);
  assert.ok(out['packages.sh'].includes("<<'JSON'\n"+out['input.json']+"JSON\n"));
  assert.ok(out['packages.py'].includes('BODY = '+out['input.json']));
});
test('Real rows distinguish missing reports from zero counts and false flags', () => {
  assert.equal(inspect(rows,row).length,3);
  assert.equal(rows[2].security_summary,null);
  assert.equal(rows[2].signed,false);
  assert.equal(rows[0].security_summary.critical,0);
  assert.equal(rows[0].app_version,rows[1].app_version);
  assert.notEqual(rows[0].version,rows[1].version);
});
test('Bad imports fail before replacing the current dataset', () => {
  for(const v of [[],{},[null],['x']]) assert.throws(()=>inspect(v,row));
  for (const bad of [{source:'Other'}, {package_id:null}, {signed:1}, {stars:-2},
      {security_summary:{high:'0'}}, {security_summary:[]}, {signatures:[5]}]) {
    assert.throws(()=>inspect([rows[0],{...rows[1],...bad}],row),/row 2/);
  }
});
