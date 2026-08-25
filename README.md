# Pwnzie

<img src="pwnzie-logo.png" width="220" alt="Pwnzie">

**The glass-box hacking range** — a safe, in-browser training range for learning
how websites get hacked. https://pwnzie.org

Ten deliberately-broken web apps, one per classic vulnerability class:

| # | Target | Class |
|---|--------|-------|
| 01 | The Front Door | SQL injection (auth bypass) |
| 02 | Badge Forgery | Insecure / forgeable session token |
| 03 | Off By One Account | Broken access control (IDOR) |
| 04 | Mirror Mirror | Reflected XSS |
| 05 | The Errand Boy | Server-side request forgery (SSRF) |
| 06 | Ping of Death | Command injection |
| 07 | Paper Trail | Path traversal (LFI) |
| 08 | Fill In The Blank | Server-side template injection (SSTI) |
| 09 | Bad Import | XML external entity (XXE) |
| 10 | None Shall Pass | JWT alg:none confusion |

You exploit each target for real and watch the exploit land through a live
**glass box** that shows the exact query, token, HTML, request, or shell command
the machine interprets — with your injection highlighted. Every target ends with
the defense. Nothing touches a real system: it all runs client-side.

## Files

- `index.html` — the entire site (self-contained, zero dependencies).
- `og.png` — the social share image (served at `/og.png`).
- `code.gs` — **optional** Google Apps Script backend for the global leaderboard.
- `LICENSE` — MIT.

## Deploy the site (Cloudflare)

Upload `index.html` **and** `og.png` together (the share image lives at
`https://pwnzie.org/og.png`).

1. Cloudflare dashboard → **Workers & Pages** → your project → **Upload assets**
   (or `wrangler pages deploy .`). Include both files.
2. Attach the custom domain `pwnzie.org` under **Custom domains / Domains**.

## Leaderboard setup (optional)

Turns the solo range into a global board. The Apps Script validates every
submitted flag server-side, so only flags actually captured in the range count.
(The flags also live in the client JS, so this is a social wall of fame, not a
hardened competition.)

1. Create a Google Sheet → **Extensions → Apps Script** → paste `code.gs`.
2. **Deploy → New deployment → Web app**: Execute as **Me**, access **Anyone**.
   Copy the `/exec` URL.
3. Paste that URL into `LEADERBOARD_URL` near the top of `index.html`'s script.
4. Redeploy the site.

Reads use JSONP and writes use a no-preflight POST, so it works cross-origin from
`pwnzie.org` with no CORS configuration.

## License

MIT © Brian Také (TMF Advisory LLC). See [LICENSE](LICENSE).
