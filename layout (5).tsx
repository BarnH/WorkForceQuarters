import './globals.css';
export const metadata = { title: 'WorkForceQuarters', description: 'Person-centred support planning for home care' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IE">
      <head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&display=swap" /></head>
      <body>{children}</body>
    </html>
  );
}
