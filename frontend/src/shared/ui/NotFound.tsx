import { Link } from 'react-router-dom';
export function NotFound() {
  return (
    <section className="mx-auto max-w-lg space-y-5 px-6 py-20 text-center">
      <h1 className="text-3xl font-semibold">Page not found</h1>
      <p className="text-muted">This page is unavailable or the product has been removed.</p>
      <Link className="btn btn-primary" to="/catalog">
        View catalog
      </Link>
    </section>
  );
}
