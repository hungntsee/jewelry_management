import { useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useCategories } from '../features/categories/hooks/useCategories';

export function CatalogLayout() {
  const [menu, setMenu] = useState(false);
  const categories = useCategories();
  return (
    <div className="min-h-dvh bg-catalog">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <header className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-16">
        <div className="flex min-h-24 flex-wrap items-center justify-between gap-4 border-b border-line">
          <Link to="/catalog" className="font-display text-3xl" onClick={() => setMenu(false)}>
            Jewelry
          </Link>
          <nav
            aria-label="Catalog navigation"
            className="hidden w-[420px] items-center justify-between gap-5 lg:flex"
          >
            <Link className="inline-flex min-h-11 items-center text-sm font-semibold" to="/catalog">
              All Jewelry
            </Link>
            {categories.data
              ?.filter((item) => item.isActive)
              .slice(0, 3)
              .map((item) => (
                <Link
                  key={item.id}
                  className="inline-flex min-h-11 items-center text-sm text-muted hover:text-ink"
                  to={`/catalog?categoryId=${item.id}`}
                >
                  {item.name}
                </Link>
              ))}
          </nav>
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold">USD</span>
            <Link className="btn btn-secondary hidden sm:inline-flex" to="/manage/products">
              Manage
            </Link>
            <button
              className="icon-button lg:hidden"
              aria-label={menu ? 'Close navigation' : 'Open navigation'}
              aria-expanded={menu}
              aria-controls="catalog-mobile-nav"
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
        {menu && (
          <nav
            id="catalog-mobile-nav"
            className="flex flex-col gap-2 border-b border-line py-4 lg:hidden"
            aria-label="Mobile catalog navigation"
          >
            <Link className="nav-link" to="/catalog" onClick={() => setMenu(false)}>
              All Jewelry
            </Link>
            {categories.data
              ?.filter((item) => item.isActive)
              .map((item) => (
                <Link
                  className="nav-link"
                  key={item.id}
                  to={`/catalog?categoryId=${item.id}`}
                  onClick={() => setMenu(false)}
                >
                  {item.name}
                </Link>
              ))}
            <Link className="nav-link" to="/manage/products" onClick={() => setMenu(false)}>
              Manage products
            </Link>
          </nav>
        )}
      </header>
      <main id="main-content" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 border-t border-line px-5 py-6 text-xs text-muted sm:px-8 lg:px-16">
        <span>Jewelry Management</span>
        <Link className="inline-flex min-h-11 items-center" to="/manage/products">
          Management workspace
        </Link>
      </footer>
    </div>
  );
}
