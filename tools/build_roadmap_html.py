#!/usr/bin/env python3
"""SimIDE — SIMIDE_ROADMAP_RESUME.md -> SIMIDE_ROADMAP_RESUME.html (for people, not agents).

Zero dependencies (Python 3 stdlib), 100 % offline, one self-contained file that opens in any browser.
The .md stays the single source of truth for agents; the .html is a generated, read-only view for the
user and other developers.

    python3 tools/build_roadmap_html.py           write SIMIDE_ROADMAP_RESUME.html
    python3 tools/build_roadmap_html.py --check   exit 1 if the .html is missing or older than the .md

The sha256 of the .md is stored in <meta name="simide-source-sha256">, so the QA runner
(run_full_simide_qa.js, check S5.10) can tell whether the .html is current. Output is deterministic.

Item specifications (P182): a heading "#### <ID> — <title>" in the specification section becomes a card with the
anchor "spec-<id>"; the item's table row links to it and the card links back to the row ("row-<id>").
"""

import pathlib
import hashlib
import html
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "SIMIDE_ROADMAP_RESUME.md")
DST = os.path.join(ROOT, "SIMIDE_ROADMAP_RESUME.html")
# status word (first words of a `code` span) -> badge class; longer keys are tried first
STATUS = {
    "DONE": "ok",
    "PARTIAL": "part",
    "IN PROGRESS": "part",
    "PENDING APPROVAL": "wait",
    "PROPOSED": "prop",
    "PLANNED": "plan",
    "APPROVED": "plan",
    "DECIDED": "plan",
    "NEEDS USER TEST": "test",
    "MONITOR": "test",
    "BLOCKED": "block",
    "DEFERRED": "block",
    "CANCELLED": "block",
    "SUPERSEDED": "block",
    "MERGED": "block",
}
STATUS_KEYS = sorted(STATUS, key=len, reverse=True)
SPEC_RE = re.compile(r"^####\s+([A-Z][A-Za-z0-9-]*)\s+—\s+(.*)$")


def status_class(code):
    for k in STATUS_KEYS:
        if code == k or code.startswith(k + " ") or code.startswith(k + " ("):
            return STATUS[k]
    return None


def code_span(m):
    c = m.group(1)
    k = status_class(c)
    return f'<span class="st {k}">{c}</span>' if k else f"<code>{c}</code>"


def inline(t):
    t = html.escape(t, quote=False).replace("\\|", "|")
    t = re.sub(r"`([^`]+)`", code_span, t)
    t = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", t)
    t = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2">\1</a>', t)
    return t


def slug(t, used):
    s = re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-")[:48] or "s"
    base, n = s, 2
    while s in used:
        s, n = f"{base}-{n}", n + 1
    used.add(s)
    return s


def table_row(cells, specs):
    m = re.match(r"^\*\*([A-Z][A-Za-z0-9-]*)\*\*$", cells[0]) if cells else None
    if not m or m.group(1) not in specs:
        return "<tr>" + "".join(f"<td>{inline(c)}</td>" for c in cells) + "</tr>"
    key = m.group(1).lower()
    first = f'<td><strong>{html.escape(m.group(1))}</strong><br><a class="sl" href="#spec-{key}">spec ↓</a></td>'
    return f'<tr id="row-{key}">' + first + "".join(f"<td>{inline(c)}</td>" for c in cells[1:]) + "</tr>"


def convert(md):
    out, toc, used, lines, i, in_list = [], [], set(), md.splitlines(), 0, None
    specs = {m.group(1) for m in (SPEC_RE.match(x) for x in lines) if m}
    in_spec = False

    def close_list():
        nonlocal in_list
        if in_list:
            out.append(f"</{in_list}>")
            in_list = None

    while i < len(lines):
        ln = lines[i]
        if ln.startswith("|"):
            close_list()
            block = []
            while i < len(lines) and lines[i].startswith("|"):
                block.append(lines[i])
                i += 1
            rows = [[c.strip() for c in re.split(r"(?<!\\)\|", r.strip().strip("|"))] for r in block if not re.match(r"^\|\s*:?-{2,}", r)]
            if rows:
                head = "".join(f"<th>{inline(c)}</th>" for c in rows[0])
                body = "".join(table_row(r, specs) for r in rows[1:])
                out.append(f'<div class="tw"><table><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table></div>')
            continue
        sm = SPEC_RE.match(ln)
        m = re.match(r"^(#{1,4})\s+(.*)", ln)
        if m and in_spec:
            out.append("</div>")
            in_spec = False
        if sm:
            close_list()
            key = sm.group(1).lower()
            out.append(
                f'<div class="spec" id="spec-{key}"><h4>{html.escape(sm.group(1))} — {inline(sm.group(2))} <a class="sl" href="#row-{key}">↑ table</a></h4>'
            )
            in_spec = True
        elif m:
            close_list()
            lvl, txt = len(m.group(1)), m.group(2)
            sid = slug(txt, used)
            if lvl in (2, 3):
                toc.append((lvl, sid, txt))
            out.append(f'<h{lvl} id="{sid}">{inline(txt)}</h{lvl}>')
        elif re.match(r"^\s*[-*]\s+", ln):
            if in_list != "ul":
                close_list()
                out.append("<ul>")
                in_list = "ul"
            item = re.sub(r"^\s*[-*]\s+", "", ln)
            item = re.sub(r"^\[([ xX])\]\s*", lambda k: "☑ " if k.group(1).lower() == "x" else "☐ ", item)
            out.append(f"<li>{inline(item)}</li>")
        elif re.match(r"^\s*\d+\.\s+", ln):
            if in_list != "ol":
                close_list()
                out.append("<ol>")
                in_list = "ol"
            item = re.sub(r"^\s*\d+\.\s+", "", ln)
            out.append("<li>" + inline(item) + "</li>")
        elif ln.startswith(">"):
            close_list()
            out.append("<blockquote>" + inline(ln.lstrip("> ").strip()) + "</blockquote>")
        elif ln.strip() in ("---", "***"):
            close_list()
            out.append("<hr>")
        elif ln.strip():
            close_list()
            out.append(f"<p>{inline(ln.strip())}</p>")
        else:
            close_list()
        i += 1
    close_list()
    if in_spec:
        out.append("</div>")
    return "\n".join(out), toc


CSS = """
:root{--bg:#f7f8fa;--card:#fff;--tx:#1f2937;--mut:#6b7280;--bd:#d9dee5;--acc:#1d4ed8;--th:#eef2f8;--code:#eef1f5}
@media (prefers-color-scheme:dark){:root{--bg:#12161d;--card:#1a1f29;--tx:#e5e7eb;--mut:#9aa3b2;--bd:#2f3745;--acc:#7aa2ff;--th:#222a36;--code:#252c38}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:14px/1.55 "Segoe UI",system-ui,-apple-system,Arial,sans-serif}
.wrap{display:flex;max-width:1500px;margin:0 auto}
nav{position:sticky;top:0;align-self:flex-start;width:270px;flex:0 0 270px;height:100vh;overflow:auto;padding:20px 12px;border-right:1px solid var(--bd);font-size:13px}
nav a{display:block;color:var(--tx);text-decoration:none;padding:3px 8px;border-radius:4px}nav a:hover{background:var(--th)}nav a.l3{padding-left:22px;color:var(--mut)}
nav .t{font-weight:600;margin:0 8px 10px}
main{flex:1;min-width:0;padding:20px 32px 60px}
.note{background:var(--card);border:1px solid var(--bd);border-left:4px solid var(--acc);padding:8px 12px;border-radius:4px;color:var(--mut);font-size:12.5px}
h1{font-size:24px;margin:16px 0 8px}h2{font-size:19px;margin:28px 0 8px;padding-bottom:4px;border-bottom:1px solid var(--bd)}h3{font-size:16px;margin:20px 0 6px}h4{font-size:14px}
.tw{overflow-x:auto;margin:8px 0 14px;border:1px solid var(--bd);border-radius:4px;background:var(--card)}
table{border-collapse:collapse;width:100%;font-size:12.5px}th,td{border-bottom:1px solid var(--bd);padding:6px 8px;text-align:left;vertical-align:top}
th{background:var(--th);position:sticky;top:0;font-weight:600}tr:hover td{background:rgba(127,127,127,.06)}
code{background:var(--code);padding:1px 4px;border-radius:3px;font:12px Consolas,Menlo,monospace}
blockquote{margin:6px 0;padding:4px 12px;border-left:3px solid var(--bd);color:var(--mut)}
.st{display:inline-block;padding:1px 7px;border-radius:10px;font-size:11px;font-weight:600;white-space:nowrap}
.st.ok{background:#dcfce7;color:#166534}.st.part{background:#fef3c7;color:#92400e}.st.wait{background:#fee2e2;color:#991b1b}
.st.prop{background:#e0e7ff;color:#3730a3}.st.plan{background:#dbeafe;color:#1e40af}.st.test{background:#f3e8ff;color:#6b21a8}.st.block{background:#e5e7eb;color:#374151}
.flt{margin:10px 0;display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:12.5px}.flt input{padding:5px 8px;border:1px solid var(--bd);border-radius:4px;background:var(--card);color:var(--tx);min-width:240px}
.spec{background:var(--card);border:1px solid var(--bd);border-radius:4px;padding:2px 12px 6px;margin:8px 0}.spec h4{margin:8px 0 4px}.spec ul{margin:4px 0;padding-left:20px}
a.sl{font-size:11px;font-weight:400;color:var(--acc);text-decoration:none;white-space:nowrap}
@media (max-width:900px){nav{display:none}main{padding:16px}}
@media print{nav,.flt{display:none}main{padding:0}}
"""

JS = """
document.getElementById('q').addEventListener('input',function(){var v=this.value.toLowerCase();
document.querySelectorAll('tbody tr, .spec').forEach(function(r){r.style.display=!v||r.textContent.toLowerCase().indexOf(v)>=0?'':'none';});});
"""


def build(md, sha):
    body, toc = convert(md)
    nav = "".join(f'<a class="l{l}" href="#{s}">{inline(t)}</a>' for l, s, t in toc)
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="simide-source-sha256" content="{sha}">
<title>SimIDE Roadmap</title><style>{CSS}</style></head>
<body><div class="wrap"><nav><div class="t">SimIDE Roadmap</div>{nav}</nav><main>
<div class="note">Reading view for the user &amp; developers, generated from <code>SIMIDE_ROADMAP_RESUME.md</code> (the agents' source of truth). Do not edit — change the .md, then run <code>python3 tools/build_roadmap_html.py</code>.</div>
<div class="flt"><input id="q" type="search" placeholder="Filter table rows and specifications (e.g. PLANNED, BENCH, SEL-3)…" aria-label="Filter rows and specifications"></div>
{body}
</main></div><script>{JS}</script></body></html>
"""


def html_sha():
    try:
        with open(DST, encoding="utf-8") as f:
            head = f.read(4096)
        m = re.search(r'name="simide-source-sha256" content="([0-9a-f]{64})"', head)
        return m.group(1) if m else None
    except OSError:
        return None


def main():
    md = pathlib.Path(SRC).read_text(encoding="utf-8")
    sha = hashlib.sha256(md.encode("utf-8")).hexdigest()
    if "--check" in sys.argv:
        ok = html_sha() == sha
        print("SIMIDE_ROADMAP_RESUME.html " + ("is current" if ok else "is STALE — run: python3 tools/build_roadmap_html.py"))
        return 0 if ok else 1
    with open(DST, "w", encoding="utf-8", newline="\n") as f:
        f.write(build(md, sha))
    print("wrote SIMIDE_ROADMAP_RESUME.html (source sha256 %s)" % sha[:12])
    return 0


if __name__ == "__main__":
    sys.exit(main())
