import { useEffect, useState } from "react";

// Anonymous id identifying this browser: the API only returns the links it created.
function getVisitorId() {
  const key = "shorty.visitor";
  let id = localStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(key, id);
  }
  return id;
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <button type="button" className="btn-ghost" onClick={copy}>
      {copied ? "Copié ✓" : "Copier"}
    </button>
  );
}

export default function App() {
  const [url, setUrl] = useState("");
  const [result, setResult] = useState(null);
  const [links, setLinks] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/links", { headers: { "X-Visitor-Id": getVisitorId() } })
      .then((r) => (r.ok ? r.json() : []))
      .then(setLinks)
      .catch(() => {});
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/shorten", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Visitor-Id": getVisitorId() },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Une erreur est survenue.");
      setResult(data);
      setLinks((prev) => [data, ...prev.filter((l) => l.code !== data.code)]);
      setUrl("");
    } catch (err) {
      setError(err.message === "Failed to fetch" ? "Serveur injoignable." : err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="container">
      <header className="hero">
        <span className="logo">✂️</span>
        <h1>Shorty</h1>
        <p className="subtitle">Des liens courts, simplement.</p>
      </header>

      <form className="shorten-form" onSubmit={handleSubmit}>
        <input
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Colle un long lien ici…"
          aria-label="URL à raccourcir"
          autoFocus
        />
        <button type="submit" className="btn-primary" disabled={loading || !url.trim()}>
          {loading ? "…" : "Raccourcir"}
        </button>
      </form>

      {error && <p className="error">{error}</p>}

      {result && (
        <section className="result" key={result.code}>
          <a href={result.short_url} target="_blank" rel="noreferrer" className="short">
            {result.short_url.replace(/^https?:\/\//, "")}
          </a>
          <CopyButton text={result.short_url} />
        </section>
      )}

      {links.length > 0 && (
        <section className="history">
          <h2>Liens récents</h2>
          <ul>
            {links.map((link) => (
              <li key={link.code}>
                <div className="link-info">
                  <a href={link.short_url} target="_blank" rel="noreferrer" className="short">
                    /{link.code}
                  </a>
                  <span className="original" title={link.url}>
                    {link.url}
                  </span>
                </div>
                <CopyButton text={link.short_url} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
