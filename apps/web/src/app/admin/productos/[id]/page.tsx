import { ProductEditor } from '@/modules/admin/components/product-editor';

// /admin/productos/nuevo crea un producto; /admin/productos/<id> edita uno.
export default function AdminProductPage() {
  return <ProductEditor />;
}
