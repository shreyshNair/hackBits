"use client";

import { useEffect, type CSSProperties } from "react";

const bodyStyle: CSSProperties = {
  margin: 0,
  minHeight: "100dvh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 24,
  fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  fontSize: 15,
  lineHeight: 1.6,
};

const cardStyle: CSSProperties = {
  width: "100%",
  maxWidth: 520,
  border: "1px solid",
  borderRadius: 12,
  padding: 32,
};

const actionsStyle: CSSProperties = { display: "flex", flexWrap: "wrap", gap: 10, marginTop: 24 };

const primaryStyle: CSSProperties = {
  height: 40,
  padding: "0 18px",
  border: "1px solid transparent",
  borderRadius: 999,
  background: "#f2600c",
  color: "#0a0a0a",
  font: "inherit",
  fontWeight: 600,
  cursor: "pointer",
};

const secondaryStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  height: 40,
  padding: "0 18px",
  border: "1px solid",
  borderRadius: 999,
  textDecoration: "none",
  fontWeight: 500,
};

/**
 * Last-resort boundary for errors in the root layout itself. It replaces the
 * whole document, so it carries its own styles and must not rely on globals.css.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const isDev = process.env.NODE_ENV !== "production";

  return (
    <html lang="en">
      <body className="hb-ge-body" style={bodyStyle}>
        <title>Something went wrong · hackBits</title>
        <meta name="robots" content="noindex" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <style>{`
          .hb-ge-body { background: #f2f2f0; color: #0a0a0a; }
          .hb-ge-card { background: #ffffff; border-color: #e2e2de; }
          .hb-ge-muted { color: #74746f; }
          .hb-ge-pre { background: #eaeae7; color: #3d3d3a; }
          .hb-ge-secondary { color: #0a0a0a; border-color: #cfcfca; }
          @media (prefers-color-scheme: dark) {
            .hb-ge-body { background: #050505; color: #f5f5f4; }
            .hb-ge-card { background: #111111; border-color: #222222; }
            .hb-ge-muted { color: #85857f; }
            .hb-ge-pre { background: #171717; color: #c4c4c0; }
            .hb-ge-secondary { color: #c4c4c0; border-color: #333333; }
          }
        `}</style>

        <main className="hb-ge-card" style={cardStyle} role="alert" aria-live="assertive">
          <p style={{ margin: 0, fontSize: 18, fontWeight: 500, letterSpacing: "-0.02em" }}>
            <span style={{ color: "#f2600c" }}>↗</span> hackBits
          </p>
          <h1 style={{ margin: "14px 0 0", fontSize: 26, lineHeight: 1.2, letterSpacing: "-0.02em" }}>
            Something went wrong
          </h1>
          <p style={{ margin: "12px 0 0" }}>
            The app hit an unexpected error and couldn&apos;t finish loading this page. Your team&apos;s data is safe.
            Try again — if it keeps happening, reload in a minute.
          </p>

          <div style={actionsStyle}>
            <button type="button" onClick={() => reset()} style={primaryStyle}>
              Try again
            </button>
            <a href="/dashboard" className="hb-ge-secondary" style={secondaryStyle}>
              Go to Dashboard
            </a>
          </div>

          {isDev && error.message ? (
            <pre
              className="hb-ge-pre"
              style={{ marginTop: 24, padding: 12, borderRadius: 999, fontSize: 12.5, overflow: "auto", whiteSpace: "pre-wrap", wordBreak: "break-word" }}
            >
              {error.message}
            </pre>
          ) : null}

          {error.digest ? (
            <p className="hb-ge-muted" style={{ margin: "16px 0 0", fontSize: 12 }}>
              Reference: <code>{error.digest}</code>
            </p>
          ) : null}
        </main>
      </body>
    </html>
  );
}