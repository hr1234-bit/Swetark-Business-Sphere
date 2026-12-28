// Only the isolated GitHub Pages build sets this project path.
export const sitePath = process.env.NEXT_PUBLIC_PAGES_BASE || "";
export const publicOnly = Boolean(sitePath);
