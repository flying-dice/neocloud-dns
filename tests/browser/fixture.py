"""Serve the extracted DNS assets at NeoCloud's app mount."""

from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from ipaddress import ip_address
import re
from threading import Lock, Thread
from urllib.parse import parse_qs, urlsplit

MOUNT = "/apps/dns"


@contextmanager
def serve(public_dir, api, mount=MOUNT):
    class Handler(SimpleHTTPRequestHandler):
        def translate_path(self, path):
            return super().translate_path(path.removeprefix(mount))

        def log_message(self, *_):
            pass

        def dispatch(self):
            path = urlsplit(self.path).path
            if self.command == "GET" and path in (mount, f"{mount}/"):
                # The installed app serves both forms directly.
                self.path = f"{mount}/index.html"
                return super().do_GET()
            if path.startswith(f"{mount}/api/"):
                size = int(self.headers.get("Content-Length", "0"))
                data = json.loads(self.rfile.read(size)) if size else None
                status, result = api.reply(self.command, self.path.removeprefix(mount), data, self.headers.get("Authorization"))
                body = json.dumps(result).encode("utf-8") if result is not None else b""
                self.send_response(status)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(body)
                return
            if self.command == "GET" and path.startswith(f"{mount}/"):
                return super().do_GET()
            self.send_error(404)

        do_GET = do_POST = do_PUT = do_DELETE = dispatch

    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=public_dir)) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}{mount}"
        finally:
            server.shutdown()
            thread.join()


SERVER = {
    "supported": False, "state": "absent", "enabled": False, "docker_reachable": False,
    "problem": "This NeoCloud node has no operator-installed DNS service adapter.",
}
WILDCARD = {"name": "host2.example.test", "address": "192.0.2.22", "subdomains": True}
OTHER = {"name": "host10.example.test", "address": "2001:db8::10", "subdomains": False}
NEW_V6 = "2001:db8::22"
ARCHIVE_V4 = {"name": "archive.example.test", "address": "192.0.2.10", "subdomains": True}
ARCHIVE_V6 = {"name": "archive.example.test", "address": "2001:db8::10", "subdomains": False}
APPROVED_RECORDS = (
    ARCHIVE_V4,
    ARCHIVE_V6,
    {"name": "gateway.example.test", "address": "192.0.2.1", "subdomains": False},
    {"name": "printer.example.test", "address": "192.0.2.24", "subdomains": False},
    {"name": "studio2.example.test", "address": "192.0.2.32", "subdomains": False},
    {"name": "studio10.example.test", "address": "192.0.2.40", "subdomains": False},
)


class Preview:
    """Respond to the DNS preview HTTP contract using reserved data in memory."""

    def __init__(self, records=(WILDCARD, OTHER)):
        self.lock = Lock()
        self.records = {(row["name"], row["address"]): row.copy() for row in records}
        self.settings = {"port": 53, "upstream": "", "log_every": False}
        self.requests = []
        self.setting_refusal = None

    def refuse_next_save(self, field):
        with self.lock:
            self.setting_refusal = field

    def board(self):
        upstream = self.settings["upstream"]
        return {
            "records": sorted(self.records.values(), key=lambda row: [
                int(part) if part.isdigit() else part for part in re.split(r"(\d+)", row["name"])
            ]),
            "settings": self.settings.copy(),
            "upstream": upstream.split(", ") if upstream else [],
            "server": dict(SERVER, port=self.settings["port"]),
        }

    def reply(self, method, url, data, authorization):
        request = urlsplit(url)
        path = request.path
        with self.lock:
            self.requests.append((method, path))
            if (method, path) == ("GET", "/api/health"):
                return 200, {"status": "ok", "readiness": "partial", "capability": SERVER}
            is_agent = path == "/api/agent/records"
            if not (is_agent or path in ("/api/board", "/api/records") or path.startswith("/api/settings/")):
                return 404, {"error": "There is no such operation."}
            assert authorization is None, "DNS sent a credential"
            if method == "GET" and (is_agent or path == "/api/board"):
                board = self.board()
                if is_agent:
                    del board["settings"]
                return 200, board
            if (is_agent or path == "/api/records") and method == "POST":
                return self.add(data)
            if (is_agent or path == "/api/records") and method == "DELETE":
                params = parse_qs(request.query)
                key = (params["name"][0], params["address"][0])
                if self.records.pop(key, None) is None:
                    return 404, {"error": "There is no such record."}
                return 200, {"removed": 1, "server": SERVER}
            if method == "PUT" and path.startswith("/api/settings/"):
                return self.save(path.split("/")[-1], data["value"])
            return 405, {"error": "There is no such operation for this method."}

    def add(self, data):
        name = data["name"].strip().lower().removesuffix(".")
        try:
            address = ip_address(data["address"].strip()).compressed
        except ValueError:
            return 422, {"error": "Not an IP address, like 192.0.2.10 or 2001:db8::10."}
        key = (name, address)
        if key in self.records:
            return 409, {"error": "That name and address are already held."}
        row = {"name": name, "address": address, "subdomains": data.get("subdomains", False)}
        self.records[key] = row
        return 201, dict(row, server=SERVER)

    def save(self, field, value):
        if field == self.setting_refusal:
            self.setting_refusal = None
            return 503, {"error": "Settings are temporarily unavailable."}
        if field == "port":
            if not re.fullmatch(r"[0-9]+", value.strip()) or not 1 <= int(value) <= 65535:
                return 422, {"error": "A number from 1 to 65535."}
            value = int(value)
        if field == "upstream":
            addresses = []
            for item in re.findall(r"[^,\s]+", value):
                try:
                    addresses.append(ip_address(item).compressed)
                except ValueError:
                    return 422, {"error": f"Not an IP address: {item}."}
            value = ", ".join(dict.fromkeys(addresses))
        self.settings[field] = value
        return 200, self.board()
