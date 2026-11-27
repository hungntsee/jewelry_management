import { createBrowserRouter, Navigate } from 'react-router-dom';
import { CatalogLayout } from '../layouts/CatalogLayout';
import { ManagementLayout } from '../layouts/ManagementLayout';
import { NotFound } from '../shared/ui/NotFound';
import { Button } from '../shared/ui/Button';

function RouteError() {
  return (
    <main className="mx-auto max-w-lg space-y-5 px-6 py-20">
      <h1 className="text-3xl font-semibold">This page could not load</h1>
      <p className="text-muted">Refresh the page and try again. Your saved data is unchanged.</p>
      <Button onClick={() => window.location.reload()}>Refresh page</Button>
    </main>
  );
}
export const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/catalog" replace />, errorElement: <RouteError /> },
  {
    path: '/catalog',
    element: <CatalogLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, lazy: () => import('../pages/CatalogPage') },
      { path: ':productId', lazy: () => import('../pages/CatalogDetailPage') },
    ],
  },
  {
    path: '/manage',
    element: <ManagementLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Navigate to="/manage/products" replace /> },
      { path: 'products', lazy: () => import('../pages/ProductsPage') },
      { path: 'products/new', lazy: () => import('../pages/ProductEditorPage') },
      { path: 'products/:productId', lazy: () => import('../pages/ProductDetailPage') },
      { path: 'products/:productId/edit', lazy: () => import('../pages/ProductEditorPage') },
      { path: 'products/:productId/inventory', lazy: () => import('../pages/InventoryPage') },
      { path: 'categories', lazy: () => import('../pages/CategoriesPage') },
      { path: 'materials', lazy: () => import('../pages/MaterialsPage') },
      { path: 'collections', lazy: () => import('../pages/CollectionsPage') },
      { path: 'collections/:collectionId', lazy: () => import('../pages/CollectionProductsPage') },
      { path: 'pricing', lazy: () => import('../pages/PricingPage') },
    ],
  },
  { path: '*', element: <NotFound /> },
]);
