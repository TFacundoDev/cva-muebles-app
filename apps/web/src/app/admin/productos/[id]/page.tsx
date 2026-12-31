import { ProductEditor } from '@/modules/admin/components/product-editor';

// /admin/productos/nuevo creates a product; /admin/productos/<id> edits one.
export default function AdminProductPage() {
  return <ProductEditor />;
}
