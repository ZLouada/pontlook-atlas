import "./globals.css";
import "./desk.css";
export const metadata = {
  title: "PontLook Atlas · Workspace",
  description: "Private lead tracking, tasks and GCC training intelligence.",
  icons: { icon: "/favicon.svg" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
