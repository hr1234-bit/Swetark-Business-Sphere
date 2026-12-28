export const emailError = "Enter a valid email address.";

// Use the same rules for HTML pattern validation and server requests.
const atom = String.raw`[a-zA-Z0-9!#$%&'*+\x2f=?^_\x60\x7b\x7c\x7d~\x2d]+`;
const label = String.raw`[a-zA-Z0-9](?:[a-zA-Z0-9\x2d]{0,61}[a-zA-Z0-9])?`;
export const emailPattern = `(?=.{1,64}@)${atom}(?:\\.${atom})*@(?:${label}\\.)+(?:[a-zA-Z]{2,63}|[xX][nN]--${label})`;
const address = new RegExp("^(?:" + emailPattern + ")$");

export function normalizeEmail(value: unknown) {
  if (typeof value !== "string") return "";
  const email = value.trim();
  if (email.length > 254 || !address.test(email)) return "";
  const [local, domain] = email.split("@");
  return local + "@" + domain.toLowerCase();
}
