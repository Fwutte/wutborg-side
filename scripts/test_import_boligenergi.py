from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase, main
from urllib.error import URLError

from import_boligenergi import HOME, copy_site


class BoligenergiTest(TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.dest = Path(temp.name) / "boligenergi"

    def test_move_site(self):
        origin = "https://www.boligenergi.dk/"
        fixtures = {
            HOME: (origin, "text/html", b"""<!doctype html><link rel="stylesheet" href="/css/main.css">
              <a href="/kontakt/#ring">Kontakt</a><a href="/wp-admin/">Admin</a>
              <a href="mailto:test@example.org">Mail</a><a href="https://example.org/">Ekstern</a>
              <img src="/hus.png" srcset="/hus.png 1x, /hus2.png 2x">
              <style>body{background:url('hus.png')}</style>"""),
            origin + "kontakt/": (origin + "kontakt/", "text/html",
                                  '<a href="../">Tilbage</a><form action="/send"></form>Å'.encode()),
            origin + "css/main.css": (origin + "css/main.css", "text/css",
                                      b'@import "layout.css"; body {background: url(../hus.png)}'),
            origin + "css/layout.css": (origin + "css/layout.css", "text/css", b"body{color:green}"),
            origin + "hus.png": (origin + "hus.png", "image/png", b"1x"),
            origin + "hus2.png": (origin + "hus2.png", "image/png", b"2x"),
        }

        def fetch(url):
            final, mime, data = fixtures.pop(url)
            return final, mime, "utf-8", data

        self.assertEqual(copy_site(self.dest, fetch), [])
        self.assertFalse(fixtures)
        home = (self.dest / "index.html").read_text()
        contact = next(self.dest.glob("*/index.html"))
        self.assertIn(f'href="/boligenergi/{contact.parent.name}/#ring"', home)
        self.assertIn('href="/boligenergi/"', contact.read_text())
        self.assertIn('action="' + origin + 'send"', contact.read_text())
        self.assertIn("Å", contact.read_text())
        self.assertIn('href="mailto:test@example.org"', home)
        self.assertIn('href="https://example.org/"', home)
        css = next(self.dest.glob("assets/css-main*.css"))
        self.assertIn("/boligenergi/assets/" + css.name, home)
        self.assertIn("/boligenergi/assets/" + next(self.dest.glob("assets/css-layout*.css")).name, css.read_text())
        image = "/boligenergi/assets/" + next(self.dest.glob("assets/hus-*.png")).name
        self.assertEqual(home.count(image), 3)
        self.assertIn(image, css.read_text())
        self.assertEqual(next(self.dest.glob("assets/hus2-*.png")).read_bytes(), b"2x")
        with self.assertRaises(FileExistsError):
            copy_site(self.dest, fetch)

    def test_unavailable_homepage(self):
        def blocked(url):
            raise URLError("blocked")
        with self.assertRaises(URLError):
            copy_site(self.dest, blocked)
        self.assertFalse(self.dest.exists())


if __name__ == "__main__":
    main()
