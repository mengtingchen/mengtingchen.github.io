import json
import re
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import urlopen

source = Path("assets/project_renderer.js").read_text()
paths = set(re.findall(r"https://(?:www\.)?modelscope\.cn/((?:models|datasets)/[\w.-]+/[\w.-]+)", source))
if not paths:
    raise RuntimeError("No ModelScope links found")

totals = {}
for path in sorted(paths):
    endpoint = "https://modelscope.cn/api/v1/" + path
    with urlopen(endpoint, timeout=25) as response:
        data = json.load(response)
    value = data["Data"]["Downloads"]
    if data["Code"] != 200 or type(value) is not int or value < 0:
        raise ValueError(f"Invalid download count for {path}")
    totals[endpoint] = value
    print(path, value)

output = Path("assets/modelscope-downloads.json")
previous = json.loads(output.read_text()) if output.exists() else {}
if previous.get("totals") != totals:
    snapshot = {"updated": datetime.now(timezone.utc).isoformat(timespec="seconds"), "totals": totals}
    output.write_text(json.dumps(snapshot, indent=2) + "\n")
