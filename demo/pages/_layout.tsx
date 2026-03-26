export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <header style={{ borderBottom: "1px solid #333", padding: "8px 16px", marginBottom: 16 }}>
        <a href="/">Home</a> · <a href="/blog">Blog</a> · <a href="/settings">Settings</a>
      </header>
      {children}
    </div>
  );
}
