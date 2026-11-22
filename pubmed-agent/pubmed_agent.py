#!/usr/bin/env python3
"""
pubmed-agent: search PubMed and download article PDFs into Google Drive,
using your institutional access through a browser profile you log into once.

Commands
  init     write a starter config to ~/.pubmed-agent/config.json
  login    open the browser so you can sign in to your library / institution
  search   search PubMed (prints a table, or JSON with --json)
  fetch    download PDFs for PMIDs (or for the top hits of --query)

Where each PDF comes from (first success wins):
  1. PubMed Central / Europe PMC open-access copy
  2. Unpaywall open-access copy (needs "email" in config)
  3. The publisher site, opened in YOUR logged-in browser profile
     (through your library proxy prefix if one is configured)

Where it goes:
  - "output_dir": a local folder. Point it at your Google Drive for Desktop
    folder and Drive syncs it automatically (simplest setup).
  - "drive_upload": true uploads straight to Google Drive through the
    Drive API instead (needs an OAuth client file; see README).
"""
from __future__ import annotations

import argparse
import csv
import datetime as dt
import json
import os
import pathlib
import re
import sys
import tempfile
import time

import requests

HOME = pathlib.Path(os.environ.get("PUBMED_AGENT_HOME", pathlib.Path.home() / ".pubmed-agent"))
CONFIG_PATH = HOME / "config.json"
PROFILE_DIR = HOME / "browser-profile"
EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils"
TOOL_NAME = "pubmed-agent"

DEFAULT_CONFIG = {
    "email": "",
    "ncbi_api_key": "",
    "proxy_prefix": "",
    "login_url": "",
    "browser_channel": "chrome",
    "browser_executable": "",
    "output_dir": "~/Google Drive/My Drive/PubMed PDFs",
    "drive_upload": False,
    "drive_folder_name": "PubMed PDFs",
    "google_client_secret": "~/.pubmed-agent/credentials.json",
    "delay_seconds": 4,
    "page_timeout_seconds": 45,
    "login_wait_seconds": 180,
}

LOGIN_HINTS = re.compile(
    r"(login|logon|signin|sign-in|sso|shibboleth|idp|openathens|wayf|saml|cas/|auth)", re.I
)


# --------------------------------------------------------------------------- config

def load_config() -> dict:
    cfg = dict(DEFAULT_CONFIG)
    if CONFIG_PATH.exists():
        cfg.update(json.loads(CONFIG_PATH.read_text()))
    for key in cfg:
        env = os.environ.get("PUBMED_AGENT_" + key.upper())
        if env is not None:
            cfg[key] = env
    return cfg


def expand(p: str) -> pathlib.Path:
    return pathlib.Path(os.path.expanduser(os.path.expandvars(p)))


def log(msg: str) -> None:
    print(msg, file=sys.stderr, flush=True)


# --------------------------------------------------------------------------- PubMed

def _ncbi_params(cfg: dict, **extra) -> dict:
    p = {"tool": TOOL_NAME, **extra}
    if cfg.get("email"):
        p["email"] = cfg["email"]
    if cfg.get("ncbi_api_key"):
        p["api_key"] = cfg["ncbi_api_key"]
    return p


def esearch(cfg: dict, query: str, retmax: int, sort: str) -> list[str]:
    r = requests.get(
        f"{EUTILS}/esearch.fcgi",
        params=_ncbi_params(cfg, db="pubmed", term=query, retmax=retmax, sort=sort, retmode="json"),
        timeout=30,
    )
    r.raise_for_status()
    return r.json()["esearchresult"]["idlist"]


def esummary(cfg: dict, pmids: list[str]) -> list[dict]:
    if not pmids:
        return []
    r = requests.get(
        f"{EUTILS}/esummary.fcgi",
        params=_ncbi_params(cfg, db="pubmed", id=",".join(pmids), retmode="json"),
        timeout=30,
    )
    r.raise_for_status()
    res = r.json()["result"]
    out = []
    for pmid in pmids:
        d = res.get(pmid)
        if not d or "error" in d:
            out.append({"pmid": pmid, "title": "", "error": d.get("error") if d else "not found"})
            continue
        ids = {a["idtype"]: a["value"] for a in d.get("articleids", [])}
        authors = [a["name"] for a in d.get("authors", []) if a.get("authtype") == "Author"]
        year = (re.search(r"\d{4}", d.get("pubdate", "")) or re.search(r"\d{4}", d.get("epubdate", "")))
        out.append({
            "pmid": pmid,
            "title": d.get("title", "").rstrip("."),
            "authors": authors,
            "first_author": d.get("sortfirstauthor") or (authors[0] if authors else ""),
            "journal": d.get("source", ""),
            "year": year.group(0) if year else "",
            "doi": ids.get("doi", ""),
            "pmcid": ids.get("pmc", "") or ids.get("pmcid", "").replace("pmc-id: ", "").split(";")[0],
            "pubtypes": d.get("pubtype", []),
        })
    return out


# --------------------------------------------------------------------------- helpers

def is_pdf(data: bytes | None) -> bool:
    return bool(data) and data[:1024].lstrip().startswith(b"%PDF-")


def safe_filename(rec: dict) -> str:
    author = (rec.get("first_author") or "Unknown").split()[0]
    words = re.sub(r"[^\w\s-]", "", rec.get("title", "")).split()
    title = "-".join(words[:8]) or "untitled"
    name = f"{author}_{rec.get('year') or 'nd'}_{title}_PMID{rec['pmid']}"
    name = re.sub(r"[^\w.-]+", "_", name)[:150]
    return name + ".pdf"


def http_pdf(url: str, timeout: int = 60) -> bytes | None:
    try:
        r = requests.get(url, timeout=timeout, allow_redirects=True,
                         headers={"User-Agent": "Mozilla/5.0 (pubmed-agent)"})
        if r.ok and is_pdf(r.content):
            return r.content
    except requests.RequestException:
        pass
    return None


# --------------------------------------------------------------------------- open-access sources

def try_pmc(rec: dict) -> bytes | None:
    pmcid = rec.get("pmcid")
    if not pmcid:
        return None
    if not pmcid.upper().startswith("PMC"):
        pmcid = "PMC" + pmcid
    return http_pdf(f"https://europepmc.org/backend/ptpmcrender.fcgi?accid={pmcid}&blobtype=pdf")


def try_unpaywall(rec: dict, cfg: dict) -> bytes | None:
    if not (rec.get("doi") and cfg.get("email")):
        return None
    try:
        r = requests.get(f"https://api.unpaywall.org/v2/{rec['doi']}",
                         params={"email": cfg["email"]}, timeout=30)
        if not r.ok:
            return None
        locs = r.json().get("oa_locations") or []
    except (requests.RequestException, ValueError):
        return None
    for loc in locs:
        url = loc.get("url_for_pdf")
        if url:
            data = http_pdf(url)
            if data:
                return data
    return None


# --------------------------------------------------------------------------- institutional browser

class Browser:
    """A persistent browser profile: cookies from your institutional login are kept between runs."""

    def __init__(self, cfg: dict, headless: bool = False):
        self.cfg = cfg
        self.headless = headless
        self._pw = None
        self.ctx = None

    def __enter__(self):
        from playwright.sync_api import sync_playwright

        PROFILE_DIR.mkdir(parents=True, exist_ok=True)
        _force_pdf_download_pref(PROFILE_DIR)
        self._pw = sync_playwright().start()
        kwargs = dict(user_data_dir=str(PROFILE_DIR), headless=self.headless,
                      accept_downloads=True, viewport={"width": 1280, "height": 900})
        exe = self.cfg.get("browser_executable")
        channel = self.cfg.get("browser_channel")
        if exe:
            kwargs["executable_path"] = str(expand(exe))
        elif channel and channel != "chromium":
            kwargs["channel"] = channel
        try:
            self.ctx = self._pw.chromium.launch_persistent_context(**kwargs)
        except Exception as e:
            if "channel" in kwargs:
                log(f"[browser] could not start '{channel}' ({e.__class__.__name__}); "
                    "falling back to Playwright's bundled Chromium")
                kwargs.pop("channel")
                self.ctx = self._pw.chromium.launch_persistent_context(**kwargs)
            else:
                raise
        return self

    def __exit__(self, *exc):
        try:
            if self.ctx:
                self.ctx.close()
        finally:
            if self._pw:
                self._pw.stop()

    # ---- helpers
    def proxied(self, url: str) -> str:
        prefix = self.cfg.get("proxy_prefix") or ""
        return prefix + url if prefix and not url.startswith(prefix) else url

    def _wait_past_login(self, page) -> bool:
        """If we landed on a sign-in page, give the user time to log in in the visible window."""
        if not LOGIN_HINTS.search(page.url):
            return True
        if self.headless:
            return False
        wait = int(self.cfg.get("login_wait_seconds", 180))
        log(f"[login] Sign-in page detected ({page.url[:80]}...). "
            f"Please log in in the browser window - waiting up to {wait}s.")
        deadline = time.time() + wait
        while time.time() < deadline:
            page.wait_for_timeout(1500)
            if not LOGIN_HINTS.search(page.url):
                page.wait_for_timeout(3000)
                return True
        return False

    def fetch_pdf_for(self, rec: dict) -> tuple[bytes | None, str]:
        if not rec.get("doi"):
            landing = f"https://pubmed.ncbi.nlm.nih.gov/{rec['pmid']}/"
            return None, f"no DOI; open {landing} manually"
        timeout = int(self.cfg.get("page_timeout_seconds", 45)) * 1000
        page = self.ctx.new_page()
        try:
            target = self.proxied(f"https://doi.org/{rec['doi']}")
            try:
                page.goto(target, wait_until="domcontentloaded", timeout=timeout)
            except Exception as e:  # a direct PDF download aborts navigation; that's fine
                if "Download is starting" not in str(e):
                    log(f"[browser] navigation issue: {str(e).splitlines()[0]}")
            page.wait_for_timeout(2500)
            if not self._wait_past_login(page):
                return None, "institutional login required - run: pubmed_agent.py login"

            candidates = self._pdf_candidates(page)
            for url in candidates:
                data = self.get_pdf(url, timeout)
                if data:
                    return data, f"publisher ({url[:90]})"
            reason = "no PDF link found on publisher page" if not candidates else "PDF link did not return a PDF (no access?)"
            return None, f"{reason}: {page.url}"
        finally:
            page.close()

    def _pdf_candidates(self, page) -> list[str]:
        try:
            found = page.evaluate(
                r"""() => {
                  const out = [];
                  document.querySelectorAll('meta[name="citation_pdf_url"]').forEach(m => {
                    if (m.content) { try { out.push(new URL(m.content, location.href).href); } catch (e) {} }
                  });
                  const rx = /(\.pdf($|[?#])|\/pdf\/|\/pdfdirect\/|\/epdf\/|pdfft|\/doi\/pdf|download=true)/i;
                  const tx = /^(download )?(full[- ]text )?pdf|view pdf|download pdf|article pdf/i;
                  document.querySelectorAll('a[href]').forEach(a => {
                    const t = (a.innerText || a.getAttribute('aria-label') || '').trim();
                    if (rx.test(a.href) || tx.test(t)) out.push(a.href);
                  });
                  return out;
                }"""
            )
        except Exception:
            found = []
        from urllib.parse import urlparse

        page_host = urlparse(page.url).netloc
        urls: list[str] = []
        for u in found:
            if not u or u.startswith("javascript:"):
                continue
            u = u.replace("/doi/epdf/", "/doi/pdfdirect/")  # Wiley reader -> raw PDF
            # links on an already-proxied page are already rewritten; only proxy foreign hosts
            needs_proxy = self.cfg.get("proxy_prefix") and urlparse(u).netloc != page_host
            for v in (u, self.proxied(u) if needs_proxy else None):
                if v and v not in urls:
                    urls.append(v)
        return urls[:8]

    def get_pdf(self, url: str, timeout: int) -> bytes | None:
        # 1) plain request that carries the browser's cookies
        try:
            r = self.ctx.request.get(url, timeout=timeout)
            body = r.body()
            if is_pdf(body):
                return body
        except Exception:
            pass
        # 2) real navigation, catching either a download or an inline PDF response
        page = self.ctx.new_page()
        got: dict = {}
        downloads: list = []

        def on_response(resp):
            if "pdf" in got:
                return
            try:
                if "pdf" in (resp.headers.get("content-type") or "").lower():
                    b = resp.body()
                    if is_pdf(b):
                        got["pdf"] = b
            except Exception:
                pass

        page.on("response", on_response)
        page.on("download", lambda d: downloads.append(d))
        try:
            try:
                page.goto(url, wait_until="commit", timeout=timeout)
            except Exception:
                pass
            start = time.time()
            deadline = start + timeout / 1000
            while time.time() < deadline and "pdf" not in got:
                if downloads:
                    try:
                        data = pathlib.Path(downloads[0].path()).read_bytes()
                        if is_pdf(data):
                            got["pdf"] = data
                    except Exception:
                        pass
                    break
                page.wait_for_timeout(500)
                if time.time() - start > 12:
                    # still sitting on an ordinary HTML page (paywall, error): stop waiting
                    try:
                        ct = page.evaluate("document.contentType") or ""
                    except Exception:
                        ct = ""
                    if "html" in ct and not LOGIN_HINTS.search(page.url):
                        break
        finally:
            page.close()
        return got.get("pdf")


def _force_pdf_download_pref(profile: pathlib.Path) -> None:
    """Make Chrome download PDFs instead of showing its viewer, so we can capture the bytes."""
    pref = profile / "Default" / "Preferences"
    pref.parent.mkdir(parents=True, exist_ok=True)
    try:
        data = json.loads(pref.read_text()) if pref.exists() else {}
    except ValueError:
        data = {}
    data.setdefault("plugins", {})["always_open_pdf_externally"] = True
    data.setdefault("download", {})["prompt_for_download"] = False
    pref.write_text(json.dumps(data))


# --------------------------------------------------------------------------- Google Drive

class DriveSink:
    SCOPES = ["https://www.googleapis.com/auth/drive.file"]

    def __init__(self, cfg: dict):
        from google.auth.transport.requests import Request
        from google.oauth2.credentials import Credentials
        from google_auth_oauthlib.flow import InstalledAppFlow
        from googleapiclient.discovery import build

        token = HOME / "google-token.json"
        creds = Credentials.from_authorized_user_file(str(token), self.SCOPES) if token.exists() else None
        if not creds or not creds.valid:
            if creds and creds.expired and creds.refresh_token:
                creds.refresh(Request())
            else:
                secret = expand(cfg["google_client_secret"])
                if not secret.exists():
                    sys.exit(f"Google OAuth client file not found at {secret}. See README 'Drive API upload'.")
                creds = InstalledAppFlow.from_client_secrets_file(str(secret), self.SCOPES).run_local_server(port=0)
            token.write_text(creds.to_json())
        self.svc = build("drive", "v3", credentials=creds, cache_discovery=False)
        self.folder_id = self._folder(cfg.get("drive_folder_name") or "PubMed PDFs")

    @staticmethod
    def _q(s: str) -> str:
        return s.replace("\\", "\\\\").replace("'", "\\'")

    def _folder(self, name: str) -> str:
        res = self.svc.files().list(
            q=f"name='{self._q(name)}' and mimeType='application/vnd.google-apps.folder' and trashed=false",
            fields="files(id)", spaces="drive").execute()
        if res["files"]:
            return res["files"][0]["id"]
        meta = {"name": name, "mimeType": "application/vnd.google-apps.folder"}
        return self.svc.files().create(body=meta, fields="id").execute()["id"]

    def exists(self, filename: str) -> bool:
        res = self.svc.files().list(
            q=f"name='{self._q(filename)}' and '{self.folder_id}' in parents and trashed=false",
            fields="files(id)").execute()
        return bool(res["files"])

    def save(self, filename: str, data: bytes) -> str:
        from googleapiclient.http import MediaFileUpload

        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as f:
            f.write(data)
            tmp = f.name
        try:
            media = MediaFileUpload(tmp, mimetype="application/pdf", resumable=True)
            meta = {"name": filename, "parents": [self.folder_id]}
            f = self.svc.files().create(body=meta, media_body=media, fields="id,webViewLink").execute()
            return f.get("webViewLink", f["id"])
        finally:
            os.unlink(tmp)


class FolderSink:
    def __init__(self, cfg: dict):
        self.dir = expand(cfg["output_dir"])
        self.dir.mkdir(parents=True, exist_ok=True)

    def exists(self, filename: str) -> bool:
        return (self.dir / filename).exists()

    def save(self, filename: str, data: bytes) -> str:
        path = self.dir / filename
        path.write_bytes(data)
        return str(path)


# --------------------------------------------------------------------------- commands

def cmd_init(args, cfg):
    HOME.mkdir(parents=True, exist_ok=True)
    if CONFIG_PATH.exists() and not args.force:
        print(f"Config already exists: {CONFIG_PATH} (use --force to overwrite)")
        return
    CONFIG_PATH.write_text(json.dumps(DEFAULT_CONFIG, indent=2) + "\n")
    print(f"Wrote {CONFIG_PATH}. Edit it: set email, proxy_prefix/login_url, output_dir.")


def cmd_login(args, cfg):
    url = args.url or cfg.get("login_url") or (
        cfg["proxy_prefix"] + "https://www.nejm.org/" if cfg.get("proxy_prefix") else "https://pubmed.ncbi.nlm.nih.gov/")
    with Browser(cfg, headless=False) as b:
        page = b.ctx.pages[0] if b.ctx.pages else b.ctx.new_page()
        page.goto(url)
        print("A browser window is open. Sign in with your institutional account "
              "(and tick 'remember me' / 'trust this device' if offered).\n"
              "When you can open a paywalled article, close the browser window to save the session.",
              flush=True)
        while True:
            try:
                if not b.ctx.pages:
                    break
                b.ctx.pages[0].wait_for_timeout(1000)
            except Exception:
                break
    print(f"Session saved in {PROFILE_DIR}")


def cmd_search(args, cfg):
    recs = esummary(cfg, esearch(cfg, args.query, args.max, args.sort))
    if args.json:
        print(json.dumps(recs, indent=2))
        return
    if not recs:
        print("No results.")
        return
    for i, r in enumerate(recs, 1):
        oa = " [PMC]" if r.get("pmcid") else ""
        print(f"{i:>3}. PMID {r['pmid']}{oa}  {r.get('first_author','')} ({r.get('year','')}) "
              f"{r.get('journal','')}\n     {r.get('title','')}\n     doi: {r.get('doi') or '-'}")


def cmd_fetch(args, cfg):
    pmids = [p.strip() for p in args.pmids if p.strip()]
    if args.query:
        pmids += esearch(cfg, args.query, args.max, args.sort)
    pmids = list(dict.fromkeys(re.sub(r"\D", "", p) for p in pmids if re.sub(r"\D", "", p)))
    if not pmids:
        sys.exit("Nothing to fetch: give PMIDs or --query.")
    if len(pmids) > 50 and not args.yes:
        sys.exit(f"{len(pmids)} articles requested. Publishers may block bulk downloading; "
                 "re-run with --yes if you really mean it.")

    recs = esummary(cfg, pmids)
    sink = DriveSink(cfg) if (cfg.get("drive_upload") in (True, "true", "1") or args.drive) else FolderSink(cfg)
    manifest = HOME / "manifest.csv"
    new_manifest = not manifest.exists()
    results = []
    browser: Browser | None = None
    delay = float(cfg.get("delay_seconds", 4))

    try:
        for i, rec in enumerate(recs, 1):
            if rec.get("error"):
                results.append({**rec, "status": "error", "detail": rec["error"]})
                continue
            fname = safe_filename(rec)
            log(f"[{i}/{len(recs)}] PMID {rec['pmid']}: {rec['title'][:70]}")
            if sink.exists(fname):
                log("   already saved, skipping")
                results.append({**rec, "status": "exists", "file": fname})
                continue

            data, source = None, ""
            if not args.browser_only:
                data, source = try_pmc(rec), "PubMed Central"
                if not data:
                    data, source = try_unpaywall(rec, cfg), "Unpaywall (open access)"
            if not data and not args.no_browser:
                if browser is None:
                    browser = Browser(cfg, headless=args.headless).__enter__()
                data, source = browser.fetch_pdf_for(rec)
                time.sleep(delay)

            if data:
                where = sink.save(fname, data)
                log(f"   saved via {source.split(' (')[0]} -> {where}")
                results.append({**rec, "status": "saved", "source": source, "file": where})
            else:
                log(f"   FAILED: {source or 'no open-access copy'}")
                results.append({**rec, "status": "failed", "detail": source or "no open-access copy",
                                "link": f"https://doi.org/{rec['doi']}" if rec.get("doi")
                                else f"https://pubmed.ncbi.nlm.nih.gov/{rec['pmid']}/"})
    finally:
        if browser:
            browser.__exit__(None, None, None)

    HOME.mkdir(parents=True, exist_ok=True)
    with manifest.open("a", newline="") as f:
        w = csv.writer(f)
        if new_manifest:
            w.writerow(["time", "pmid", "doi", "title", "status", "source_or_detail", "file"])
        now = dt.datetime.now().isoformat(timespec="seconds")
        for r in results:
            w.writerow([now, r["pmid"], r.get("doi", ""), r.get("title", ""), r["status"],
                        r.get("source") or r.get("detail", ""), r.get("file", "")])

    summary = {
        "saved": sum(r["status"] == "saved" for r in results),
        "already_had": sum(r["status"] == "exists" for r in results),
        "failed": [{"pmid": r["pmid"], "title": r.get("title"), "reason": r.get("detail"), "link": r.get("link")}
                   for r in results if r["status"] in ("failed", "error")],
        "destination": getattr(sink, "dir", None) and str(sink.dir) or f"Google Drive folder '{cfg.get('drive_folder_name')}'",
    }
    print(json.dumps(summary, indent=2))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)

    p = sub.add_parser("init", help="write a starter config")
    p.add_argument("--force", action="store_true")

    p = sub.add_parser("login", help="open the browser to sign in with your institution")
    p.add_argument("--url", help="page to open (default: login_url from config)")

    for name in ("search", "fetch"):
        p = sub.add_parser(name)
        if name == "search":
            p.add_argument("query")
            p.add_argument("--json", action="store_true")
        else:
            p.add_argument("pmids", nargs="*", help="PMIDs to download")
            p.add_argument("--query", help="also download the top --max hits for this PubMed query")
            p.add_argument("--drive", action="store_true", help="upload via Drive API (overrides config)")
            p.add_argument("--headless", action="store_true", help="hide the browser (more likely to be blocked)")
            p.add_argument("--no-browser", action="store_true", help="open-access sources only")
            p.add_argument("--browser-only", action="store_true", help="skip open-access sources")
            p.add_argument("--yes", action="store_true", help="allow more than 50 articles")
        p.add_argument("--max", type=int, default=20)
        p.add_argument("--sort", default="relevance", choices=["relevance", "pub_date", "first_author", "journal"])

    args = ap.parse_args(argv)
    cfg = load_config()
    {"init": cmd_init, "login": cmd_login, "search": cmd_search, "fetch": cmd_fetch}[args.cmd](args, cfg)


if __name__ == "__main__":
    main()
