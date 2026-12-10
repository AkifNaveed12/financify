"use client";

/** Replaces the root layout when it fails, so it cannot rely on globals.css or fonts. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#f8fafc", color: "#101828" }}>
        <title>Financeify is unavailable</title>
        <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, textAlign: "center" }}>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 600, margin: 0 }}>Financeify couldn&apos;t load</h1>
            <p style={{ color: "#667085", fontSize: 14, margin: "8px 0 20px" }}>Something went wrong while starting the app.</p>
            <button
              onClick={retry}
              style={{ height: 40, padding: "0 16px", borderRadius: 6, border: 0, background: "#245fb3", color: "#fff", fontWeight: 600, cursor: "pointer" }}
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
