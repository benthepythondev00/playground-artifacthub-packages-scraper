import importlib.util
import io
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('example', ROOT/'examples/packages.py')
example = importlib.util.module_from_spec(spec)
spec.loader.exec_module(example)
ROWS = json.loads((ROOT/'examples/nginx.json').read_text())


class Bundle(unittest.TestCase):
    def test_sources(self):
        page = (ROOT/'index.html').read_text()
        metadata = json.loads(re.search('application/ld\\+json">(.*?)</script>', page, re.S)[1])
        self.assertEqual(metadata['isBasedOn'], 'https://apify.com/benthepythondev/artifacthub-packages-scraper')
        self.assertIn('href="' + metadata['isBasedOn'] + '"', page)
        self.assertNotIn('__FONT__', page)
        self.assertNotIn('<script src=', page)
        fields = json.loads((ROOT/'schema/dataset.json').read_text())['views']['overview']['transformation']['fields']
        self.assertEqual(fields, list(json.loads((ROOT/'schema/row.json').read_text())['properties']))
        for row in ROWS:
            self.assertEqual(list(row),fields)

    def test_preview_has_no_network(self):
        with patch.object(example,'urlopen') as api, patch.object(sys,'argv',['packages.py']), patch('sys.stdout',new_callable=io.StringIO) as out:
            example.main()
            api.assert_not_called()
            self.assertEqual(json.loads(out.getvalue())['input'],{'query':'nginx','maxResults':3})

    def test_run_and_receipt(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, APIFY_TOKEN='dummy'), \
                patch.object(sys,'argv',['packages.py','--run']), patch('sys.stdout',new_callable=io.StringIO), \
                patch.object(example,'urlopen') as api:
            before = Path.cwd()
            os.chdir(tmp)
            self.addCleanup(os.chdir,before)
            try:
                receipt = Path('.packages-first-use.json')
                for bad in [[], {'error':'no'}, [{'source':'Artifact Hub'}]]:
                    api.return_value = io.BytesIO(json.dumps(bad).encode())
                    with self.assertRaises(SystemExit):
                        example.main()
                    self.assertFalse(receipt.exists())
                for rows in [ROWS,ROWS[:1]]:
                    api.return_value = io.BytesIO(json.dumps(rows).encode())
                    example.main()
                    req = api.call_args.args[0]
                    self.assertEqual(req.get_header('Authorization'),'Bearer dummy')
                    self.assertEqual(json.loads(req.data), example.BODY)
                    self.assertNotIn('dummy',req.full_url)
                self.assertEqual(json.loads(receipt.read_text()),{'event':'first_nonempty_response','rows':3})
            finally:
                os.chdir(before)

    def test_shell_sends_same_body_without_interpreting_query(self):
        query = """nginx ' $(printf BAD) "$&" """
        command = """const {requestFor,samples}=require('./request.js');
          const r=requestFor({query:process.argv[1]},require('./schema/input.json'),require('./schema/snapshot.json'));
          console.log(samples(r,'')['packages.sh'])"""
        script = subprocess.check_output(['node','-e',command,query],cwd=ROOT,text=True)
        fake = 'function curl() { printf "%s\\n" "$@"; command cat; }\n'
        out = subprocess.check_output(['bash','-c',fake+script],text=True,env={'APIFY_TOKEN':'dummy','PATH':os.defpath})
        self.assertIn(example.URL,out)
        self.assertEqual(json.loads(out[out.index('{'):]),dict(query=query.strip(),maxResults=3))
