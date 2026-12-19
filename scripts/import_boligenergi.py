"""Save a reviewable static copy of the public Boligenergi pages. Requires Python 3.10+."""

from collections import deque
from hashlib import sha256
from html import escape
from html.parser import HTMLParser
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from urllib.error import URLError
from urllib.parse import quote, urldefrag, urljoin, urlsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request

HOME = "https://boligenergi.dk/"
DESTINATION = Path(__file__).resolve().parents[1] / "boligenergi"
MAX_FILE = 25 * 1024 * 1024
CSS_URL = re.compile(r"""(url\(\s*|@import\s+)(["']?)([^"')]+?)\2(?=\s*\)|;|\s|$)""", re.I)


def public_url(url):
    parts = urlsplit(url)
    return (parts.scheme == "https"
            and parts.netloc.lower() in ("boligenergi.dk", "www.boligenergi.dk")
            and not re.search(r"/(?:wp-admin|wp-json|wp-login\.php|admin|login|logout)(?:/|$)", parts.path, re.I))


class PublicRedirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not public_url(newurl):
            raise URLError("Redirect outside Boligenergi")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def download(url):
    with build_opener(PublicRedirects).open(Request(url), timeout=25) as response:
        data = response.read(MAX_FILE + 1)
        if len(data) > MAX_FILE:
            raise ValueError(f"File exceeds the Pages limit: {url}")
        return response.url, response.headers.get_content_type(), response.headers.get_content_charset(), data


def filename(url, mime):
    path = urlsplit(url).path
    name = re.sub(r"[^a-zA-Z0-9._-]", "-", path.strip("/")).strip(".-") or "page"
    suffix = {"text/html": ".html", "text/css": ".css", "application/javascript": ".js",
              "text/javascript": ".js"}.get(mime, Path(name).suffix[:12])
    key = sha256(url.encode()).hexdigest()[:12]
    stem = Path(name).stem[:70]
    if mime == "text/html":
        return f"{stem}-{key}/index.html"
    return f"assets/{stem}-{key}{suffix}"


def rewrite_css(text, link):
    return CSS_URL.sub(lambda m: m[1] + m[2] + link(m[3]) + m[2], text)


class Page(HTMLParser):
    """Preserve the original markup outside tags with resource references."""

    def __init__(self, source, base, resolve):
        super().__init__(convert_charrefs=False)
        self.base = base
        self.resolve = resolve
        self.edits = []
        self.lines = [0] + [m.end() for m in re.finditer("\n", source)]
        self.in_style = False
        self.feed(source)
        self.close()

    def edit(self, before, after):
        line, column = self.getpos()
        start = self.lines[line - 1] + column
        self.edits.append((start, start + len(before), after))

    def link(self, value):
        return self.resolve(self.base, value)

    def handle_starttag(self, tag, attrs):
        self.in_style = tag == "style"
        settings = dict(attrs)
        if tag == "base" and settings.get("href"):
            self.base = urljoin(self.base, settings["href"])
            self.edit(self.get_starttag_text(), "")
            return
        if tag == "link" and not set((settings.get("rel") or "").lower().split()).intersection(
                {"stylesheet", "icon", "apple-touch-icon", "preload", "modulepreload"}):
            return
        updated = []
        for key, value in attrs:
            if value and key in ("href", "src", "data-src", "poster", "background", "data-original"):
                value = self.link(value)
            elif value and key in ("srcset", "data-srcset") and "data:" not in value:
                value = re.sub(r"(^|,\s*)([^,\s]+)", lambda m: m[1] + self.link(m[2]), value)
            elif value and key == "style":
                value = rewrite_css(value, self.link)
            elif value and key in ("action", "formaction"):
                value = urljoin(self.base, value)
            updated.append((key, value))
        if tag == "form" and not settings.get("action"):
            updated = [(k, v) for k, v in updated if k != "action"] + [("action", self.base)]
        if updated != attrs:
            raw = self.get_starttag_text()
            fields = "".join(" " + k + (f'="{escape(v)}"' if v is not None else "") for k, v in updated)
            self.edit(raw, "<" + tag + fields + ("/>" if raw.endswith("/>") else ">"))

    def handle_endtag(self, tag):
        if tag == "style":
            self.in_style = False

    def handle_data(self, data):
        if self.in_style:
            self.edit(data, rewrite_css(data, self.link))

    def render(self, source):
        for start, end, value in reversed(self.edits):
            source = source[:start] + value + source[end:]
        return source


def copy_site(destination, fetch=download):
    if destination.exists():
        raise FileExistsError(f"Keeping existing copy in {destination}")
    queue = deque([HOME])
    seen = {HOME}
    files = {}
    documents = []
    skipped = []

    def resolve(base, value):
        if not value or value.startswith(("#", "data:", "mailto:", "tel:", "javascript:")):
            return value
        url, anchor = urldefrag(urljoin(base, value.strip()))
        url = quote(url, safe=":/?&=,;+%@$!'()*~")
        if url.startswith("http://"):
            url = "https://" + url[7:]
        if public_url(url) and url not in seen:
            if len(seen) >= 500:
                raise ValueError("Reached 500 URLs. Review site scope before importing.")
            seen.add(url)
            queue.append(url)
        path = files.get(url)
        if not path:
            return urljoin(base, value)
        return "/boligenergi/" + path.removesuffix("index.html") + ("#" + anchor if anchor else "")

    with TemporaryDirectory(dir=destination.parent) as temp:
        output = Path(temp) / "boligenergi"
        (output / "assets").mkdir(parents=True)
        total_bytes = 0
        while queue:
            url = queue.popleft()
            if url in files:
                continue
            try:
                final, mime, charset, data = fetch(url)
            except (URLError, TimeoutError) as error:
                if url == HOME:
                    raise
                skipped.append((url, str(error)))
                continue
            if url == HOME and mime != "text/html":
                raise ValueError("Expected an HTML homepage")
            if final in files:
                files[url] = files[final]
                continue
            total_bytes += len(data)
            if total_bytes > 250 * 1024 * 1024:
                raise ValueError("Reached 250 MiB. Review site scope before importing.")
            name = "index.html" if url == HOME else filename(final, mime)
            files[url] = files[final] = name
            target = output / name
            target.parent.mkdir(exist_ok=True)
            if mime not in ("text/html", "text/css"):
                target.write_bytes(data)
                continue
            encoding = charset or "utf-8"
            try:
                text = data.decode(encoding)
            except UnicodeDecodeError:
                encoding = "windows-1252"
                text = data.decode(encoding)
            documents.append((target, final, mime, encoding, text))
            if mime == "text/html":
                Page(text, final, resolve)
            else:
                rewrite_css(text, lambda value: resolve(final, value))

        # Wait until redirects and response types are known before replacing links.
        for target, final, mime, encoding, text in documents:
            if mime == "text/html":
                text = Page(text, final, resolve).render(text)
            else:
                text = rewrite_css(text, lambda value: resolve(final, value))
            target.write_bytes(text.encode(encoding))
        output.rename(destination)
    return skipped


if __name__ == "__main__":
    try:
        missing = copy_site(DESTINATION)
    except (OSError, ValueError) as error:
        raise SystemExit(f"Import afbrudt: {error}")
    for url, reason in missing:
        print(f"Beholdt eksternt link til {url} ({reason})")
    print(f"Kopi gemt i {DESTINATION}. Gennemgå filer, links, scripts og formularer før udgivelse.")
