import "./globals.css";
import { sitePath } from "./site-mode";
export const metadata = {
  icons: {
    icon: {
      url: sitePath + "/sphere-rise.svg",
      type: "image/svg+xml",
      sizes: "any",
    },
  },
  title: "Swetark BusinessSphere | Workforce Planning",
  description:
    "Build role briefs, plan handovers and estimate seasonal staffing needs with Swetark BusinessSphere.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
