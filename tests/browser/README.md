# DNS browser acceptance

CI builds the pinned Fleet assets, seals one Linux archive with the pinned NeoC release, and runs the extracted public files in Chromium and WebKit. The loopback fixture models the shipped preview HTTP contract and keeps records and settings in memory. It binds only an ephemeral HTTP port. The browser blocks requests outside the app mount. All record and upstream examples use reserved names or documentation addresses.
One case serves the approved card's records from a fixture DNS adapter (`Provider`) that also runs the server: it
reports `capabilities` (control, log, docker), turns the server on and off, makes it again on Retry, returns its log
and changes which Docker runs it. So the states blocked on the platform (NEOC-616) are built and checked before the
live provider offers them. The qualified provider never reports these capabilities.

Use Playwright 1.58 and one of its installed browsers. Pass the public directory extracted from the sealed release to the runner.

```shell
python -m pip install -r tests/browser/requirements.txt
python -m playwright install chromium webkit
python -B tests/browser/check_dns.py --browser chromium --public-dir DIST/public
python -B tests/browser/check_dns.py --browser webkit --public-dir DIST/public
```
