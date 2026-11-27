import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Box, Gem, Grid2X2, Layers, Menu, Tag, X, ExternalLink } from 'lucide-react';

const navigation = [
  { to: '/manage/products', label: 'Products', icon: Box },
  { to: '/manage/categories', label: 'Categories', icon: Grid2X2 },
  { to: '/manage/materials', label: 'Materials', icon: Gem },
  { to: '/manage/collections', label: 'Collections', icon: Layers },
  { to: '/manage/pricing', label: 'Pricing guide', icon: Tag },
];
export function ManagementLayout() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const active =
    navigation.find((item) => location.pathname.startsWith(item.to))?.label || 'Workspace';
  return (
    <div className="min-h-dvh bg-canvas">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-56 flex-col border-r border-line bg-white p-4 lg:flex">
        <Link to="/catalog" className="flex min-h-16 items-center gap-3 px-3 font-display text-2xl">
          <Gem className="text-brand" aria-hidden="true" />
          Jewelry
        </Link>
        <p className="mb-6 mt-4 px-3 text-xs text-muted">Management workspace</p>
        <nav aria-label="Management navigation" className="space-y-2">
          {navigation.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className="nav-link">
              <Icon size={20} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>
        <Link to="/catalog" className="nav-link mt-auto border-t border-line pt-4">
          <ExternalLink size={18} aria-hidden="true" />
          View catalog
        </Link>
      </aside>
      <div className="lg:ml-56">
        <header className="flex min-h-20 items-center justify-between gap-4 border-b border-line bg-white px-5 sm:px-8">
          <div className="flex items-center gap-3">
            <button
              className="icon-button lg:hidden"
              aria-label={open ? 'Close navigation' : 'Open navigation'}
              aria-controls="management-mobile-nav"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {open ? <X size={22} /> : <Menu size={22} />}
            </button>
            <p className="text-sm text-muted">
              Workspace <span className="mx-3">/</span>
              <span className="font-semibold text-ink">{active}</span>
            </p>
          </div>
          <Link
            to="/catalog"
            className="inline-flex min-h-11 items-center font-display text-lg sm:text-xl"
          >
            Jewelry
          </Link>
        </header>
        {open && (
          <nav
            id="management-mobile-nav"
            aria-label="Mobile management navigation"
            className="space-y-1 border-b border-line bg-white p-4 lg:hidden"
          >
            {navigation.map(({ to, label, icon: Icon }) => (
              <NavLink className="nav-link" key={to} to={to} onClick={() => setOpen(false)}>
                <Icon size={18} aria-hidden="true" />
                {label}
              </NavLink>
            ))}
            <Link to="/catalog" className="nav-link">
              View catalog
            </Link>
          </nav>
        )}
        <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1600px] px-5 py-8 sm:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
