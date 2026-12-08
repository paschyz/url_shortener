from pathlib import Path
import random

from flask import Flask, abort, jsonify, redirect, request, send_from_directory

# Build output of the React app (frontend/dist), served by Flask in production.
DIST_DIR = Path(__file__).parent / "frontend" / "dist"

app = Flask(__name__, static_folder=None)
urls = dict()  # code (int) -> original url (str)


def generate_code():
    return random.randint(1000, 9999)


def normalize(url):
    if not url.startswith(("http://", "https://")):
        url = "https://" + url
    return url


def link_json(code):
    return {
        "code": code,
        "url": urls[code],
        "short_url": f"{request.host_url}{code}",
    }


# ---------- API ----------

@app.post("/api/shorten")
def shorten():
    data = request.get_json(silent=True) or {}
    url = str(data.get("url", "")).strip()
    if not url:
        return jsonify(error="Please enter a URL."), 400
    url = normalize(url)

    code = next((c for c, u in urls.items() if u == url), None)
    if code is None:
        code = generate_code()
        while code in urls:
            code = generate_code()
        urls[code] = url

    return jsonify(link_json(code)), 201


@app.get("/api/links")
def list_links():
    return jsonify([link_json(c) for c in reversed(list(urls))])


# ---------- Redirect ----------

@app.get("/<int:code>")
def redirect_url(code):
    if code not in urls:
        abort(404)
    return redirect(urls[code], 302)


# ---------- Frontend (production build) ----------

@app.get("/")
@app.get("/<path:path>")
def frontend(path="index.html"):
    if not DIST_DIR.exists():
        return "Frontend not built. Run `npm run build` in frontend/, or use `npm run dev`.", 404
    if (DIST_DIR / path).is_file():
        return send_from_directory(DIST_DIR, path)
    return send_from_directory(DIST_DIR, "index.html")


if __name__ == "__main__":
    app.run(port=5001, debug=True)
