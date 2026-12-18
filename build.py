"""Embed the checked-in assets so the entire explorer works on file://."""
import base64
import json
from pathlib import Path
import subprocess

root = Path(__file__).resolve().parent


def read(name):
    return (root / name).read_text(encoding="utf-8")


def load(name):
    return json.loads(read(name + ".json"))


data = {key: load("schema/" + key) for key in ["snapshot", "input", "output", "dataset", "row"]}
data.update(sample=load("examples/nginx"), template=read("sample.py.in"))
css = read("theme.css").replace("__FONT__", base64.b64encode((root / "plex.woff2").read_bytes()).decode())
payload = json.dumps(data, separators=(",", ":")).replace("<", r"\u003c")
script = "const data = " + payload + ";\n" + read("request.js") + "\n" + read("app.js")
page = read("page.html.in").replace("__STYLE__", css).replace("__SCRIPT__", script)
(root / "index.html").write_text(page, encoding="utf-8")
subprocess.run(["node", "generate.cjs"], cwd=root, check=True)
