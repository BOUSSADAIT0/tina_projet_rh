import { useState } from 'react';
import Sidebar, { MobileMenuButton } from './Sidebar';

export default function AppShell({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="h-full flex">
      <Sidebar mobileOpen={mobileOpen} onMobileClose={() => setMobileOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        <header className="md:hidden flex items-center gap-3 px-4 py-3 border-b border-warm-200 bg-white shrink-0">
          <MobileMenuButton onClick={() => setMobileOpen(true)} />
          <p className="text-sm font-bold text-earth-800">A3S — RH</p>
        </header>
        <main className="flex-1 overflow-hidden min-h-0">{children}</main>
      </div>
    </div>
  );
}
