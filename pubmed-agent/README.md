# pubmed-agent

Search PubMed and save full-text PDFs to Google Drive, using **your institutional library access**.
It comes with a Claude Code subagent (`.claude/agents/pubmed-librarian.md`), so you can just ask:

> "Find RCTs and meta-analyses from the last 5 years on SGLT2 inhibitors in HFpEF and put the PDFs in my Drive."

## How it works

```
PubMed search (NCBI E-utilities)
   └─ for each article, first source that works:
        1. PubMed Central / Europe PMC free copy
        2. Unpaywall free copy
        3. Publisher site in YOUR browser profile, through your library proxy
           (you log in once; cookies are saved in ~/.pubmed-agent/browser-profile)
   └─ save as  Author_Year_Title_PMID12345.pdf
        → a Google Drive for Desktop folder (default), or Drive API upload
```

If the publisher sends it to a sign-in page, the browser window stays open and the tool waits for you to log in (SSO, Duo, and so on).

**Run this on your own computer**, not in a cloud sandbox. It needs a visible browser you can log into, and your library proxy may only accept your network.

## Setup (once, about 10 minutes)

```bash
cd pubmed-agent
python3 -m pip install -r requirements.txt
python3 -m playwright install chromium
```

```bash
python3 pubmed_agent.py init
```

Then edit `~/.pubmed-agent/config.json` (see `config.example.json`):

| key | what to put |
|---|---|
| `email` | Your email. NCBI asks for it, and Unpaywall requires it. |
| `proxy_prefix` | Your library's link prefix. Find it in your library's "proxy bookmarklet" or by opening any article from the library website and copying the part before the article URL. Common shapes: EZproxy: `https://login.ezproxy.UNIV.edu/login?url=` · OpenAthens: `https://go.openathens.net/redirector/UNIV.edu?url=` · Leave it **empty** if your access works by campus IP/VPN or by "Access through your institution" on publisher sites. |
| `login_url` | The page `login` opens, e.g. your library's proxy login page. |
| `output_dir` | Your Google Drive for Desktop folder, e.g. macOS `~/Library/CloudStorage/GoogleDrive-you@gmail.com/My Drive/PubMed PDFs`, Windows `G:/My Drive/PubMed PDFs`. |
| `browser_channel` | `chrome` (default; uses your installed Google Chrome, which SSO pages like best), `msedge`, or `chromium`. |

### Log in with your institutional account

```bash
python3 pubmed_agent.py login
```

A browser window opens. Sign in through your library and tick "remember me" or "trust this device" if offered. Open one paywalled article to confirm access works, then close the window. The session is saved and reused. Run `login` again whenever it expires (often every few days to weeks).

The tool uses its own browser profile and never touches your everyday Chrome profile or passwords.

### Saving to Google Drive: two options

**A. Google Drive for Desktop (recommended).** Install Drive for Desktop, set `output_dir` to a folder inside it, and you're done.

**B. Drive API upload** (no desktop app; works on servers):
1. In Google Cloud Console, create a project, enable the **Google Drive API**, and create an **OAuth client ID** of type *Desktop app*.
2. Download the JSON to `~/.pubmed-agent/credentials.json`.
3. Set `"drive_upload": true`. On the first run a browser asks you to approve access. The tool only gets the `drive.file` scope, so it can only see files and folders it created itself, and it saves into a "PubMed PDFs" folder that it creates.

## Usage

```bash
python3 pubmed_agent.py search '"atrial fibrillation"[MeSH] AND apixaban AND 2022:2026[dp]' --max 10
```

```bash
python3 pubmed_agent.py fetch 38012345 37654321
```

```bash
python3 pubmed_agent.py fetch --query "colchicine coronary disease randomized" --max 5
```

Useful flags for `fetch`: `--no-browser` (free copies only), `--browser-only`, `--headless` (publishers block it more), `--drive` (force Drive API upload).

Every run appends to `~/.pubmed-agent/manifest.csv`. Failures print a DOI link so you can grab the paper manually or request it through interlibrary loan.

### With Claude Code

Open Claude Code **on your computer** in this repo and ask in plain language, or call the agent by name: "use the pubmed-librarian agent to …". To use it in every project, copy `.claude/agents/pubmed-librarian.md` to `~/.claude/agents/` and change the script path in it to an absolute path.

## Limits and etiquette

- Personal-use downloading through your institution is normally fine. **Systematic or bulk downloading usually breaks license terms** and can get your whole institution's access cut off. The tool waits 4 seconds between publisher requests and refuses more than 50 articles at once unless you pass `--yes`.
- Some publishers use bot checks (Cloudflare, "are you a robot"). If one appears in the window, solve it and the tool carries on. Sites that block it outright show up as failures with links.
- Articles without a DOI can't go through the publisher path; you get the PubMed link instead.
