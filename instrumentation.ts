// The free hosting plan puts the server to sleep after 15 minutes without a
// visit, and the next visitor then waits on the host's loading page. Requesting
// a small file through the public address keeps the server awake.
export function register() {
  const origin = process.env.RENDER_EXTERNAL_URL;
  if (process.env.NEXT_RUNTIME !== "nodejs" || !origin) return;
  const every = Number(process.env.SPHERE_AWAKE_MS) || 10 * 60_000;
  setInterval(() => {
    fetch(origin + "/sphere-rise.svg", {
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    })
      .then((response) => response.arrayBuffer())
      .catch(() => console.warn("Keep-awake request failed."));
  }, every).unref();
}
