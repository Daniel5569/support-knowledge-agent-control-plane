import "./globals.css";

export const metadata = {
  title: "Support Knowledge Agent Control Plane",
  description: "Support reply queue with fixed rules, citations and approvals. Demo, no AI model."
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
