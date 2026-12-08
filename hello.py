from flask import Flask, request, abort, redirect
from markupsafe import escape
import random

app = Flask(__name__)
urls = dict()


def generate_code():
    return random.randint(1000, 9999)


@app.route("/")
def konichiwa():
    return "<p>konichiwa yokoso orene app e</p>"


@app.route("/shorten/<path:url>")
def url(url):
    if url in urls.values():
        return "<p>url already shortened</p>"
    code = generate_code()
    while code in urls:
        code = generate_code()
    urls[code] = url
    short = f"http://localhost:5001/{code}"
    return f'<p>here is your shortened url: <a href="{short}">{short}</a></p>'


@app.route("/<int:shortened_url>")
def redirect_url(shortened_url):
    if shortened_url not in urls:
        return "<p>url not saved</p>"
    original_url = urls[shortened_url]
    if not original_url.startswith(("http://", "https://")):
        original_url = "https://" + original_url
    return redirect(original_url, 302)


if __name__ == "__main__":
    app.run(port=5001, debug=True)
