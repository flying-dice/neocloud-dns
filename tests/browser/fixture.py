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
            "server": dict(self.server(), port=self.settings["port"]),
        }

    def server(self):
        return SERVER

    def reply(self, method, url, data, authorization):
        request = urlsplit(url)
        path = request.path
        with self.lock:
            self.requests.append((method, path))
            if (method, path) == ("GET", "/api/health"):
                return 200, {"status": "ok", "readiness": "partial", "capability": SERVER}
            is_agent = path == "/api/agent/records"
            if path in ("/api/server", "/api/server/retry", "/api/log", "/api/docker"):
                assert authorization is None, "DNS sent a credential"
                return self.reply_provider(method, path, data)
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

    def reply_provider(self, method, path, data):
        """Operations only a DNS service adapter offers; the qualified provider has none."""
        return 404, {"error": "There is no such operation."}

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


# The approved card's server: answering on port 53, in Docker on this machine (NEOC-616 has no live adapter yet).
LOG_LINES = (
    "dnsmasq: started, version 2.90 cachesize 1000",
    "dnsmasq: compile time options: IPv6 GNU-getopt no-DBus no-UBus no-i18n no-IDN DHCP no-DHCPv6 no-Lua TFTP",
    "dnsmasq: using nameserver 198.51.100.53#53",
    "dnsmasq: read /etc/dnsmasq.conf: 6 addresses configured",
)
QUESTION_LINES = (
    "dnsmasq: query[A] archive.example.test from 192.0.2.52",
    "dnsmasq: config archive.example.test is 192.0.2.10",
)
DOCKER_REFUSAL = "The address is not one Docker can be reached at."


class Provider(Preview):
    """A DNS service adapter that runs the server in Docker: the states the qualified provider cannot reach yet.

    It reports ``capabilities`` (control, log, docker) on the board's server, turns the server on and off, makes it
    again on Retry, returns its log and changes which Docker runs it. The qualified provider reports none of these.
    """

    def __init__(self, records=APPROVED_RECORDS, *, state="running", enabled=True, current=True, problem=None,
                 docker_reachable=True):
        super().__init__(records)
        self.state = dict(enabled=enabled, state=state, current=current, problem=problem,
                          docker_reachable=docker_reachable, docker={"address": "", "version": "27.0.3", "image": "dnsmasq 2.90"})

    def server(self):
        return dict(self.state, supported=True, capabilities=["control", "log", "docker"])

    def reply_provider(self, method, path, data):
        if (method, path) == ("PUT", "/api/server") and isinstance(data, dict) and isinstance(data.get("enabled"), bool):
            if not self.state["docker_reachable"]:
                return 409, {"error": "Docker isn’t reachable."}
            on = data["enabled"]
            self.state.update(enabled=on, state="running" if on else "absent", current=True, problem=None)
            return 200, self.board()
        if (method, path) == ("POST", "/api/server/retry") and self.state["enabled"]:
            self.state.update(state="running", current=True, problem=None)
            return 200, self.board()
        if (method, path) == ("GET", "/api/log"):
            if not self.state["enabled"] or self.state["state"] == "absent":
                return 200, {"lines": None}
            return 200, {"lines": list(LOG_LINES + (QUESTION_LINES if self.settings["log_every"] else ()))}
        if (method, path) == ("PUT", "/api/docker") and isinstance(data, dict) and isinstance(data.get("address"), str):
            address = data["address"].strip()
            if address and not re.fullmatch(r"(?:tcp|ssh)://[\w.-]+(?::\d+)?", address):
                return 422, {"error": DOCKER_REFUSAL}
            self.state["docker"]["address"] = address
            self.state["docker_reachable"] = True
            return 200, self.board()
        return 404, {"error": "There is no such operation."}
