// Only the isolated GitHub Pages build sets this project path.
export const sitePath = process.env.NEXT_PUBLIC_PAGES_BASE || "";
export const publicOnly = Boolean(sitePath);
// Only the public export links to an external, reviewed account server.
export const accountOrigin = publicOnly
  ? process.env.NEXT_PUBLIC_ACCOUNT_ORIGIN || ""
  : "";
export const publicSignup =
  !!accountOrigin && process.env.NEXT_PUBLIC_ACCOUNT_SIGNUP === "verified";
