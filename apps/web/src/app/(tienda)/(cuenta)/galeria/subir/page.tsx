import type { Metadata } from 'next';
import Link from 'next/link';
import { UploadPhotoForm } from '@/modules/gallery/components/upload-photo-form';

export const metadata: Metadata = {
  title: 'Subí tu foto',
  description: 'Mostranos cómo quedó tu mueble en tu casa.',
};

export default function UploadPhotoPage() {
  return (
    <section className="wrap flex flex-col gap-6 py-8 md:py-12">
      <nav aria-label="Ruta" className="text-[13px] text-muted">
        <Link href="/galeria" className="transition-colors hover:text-ink hover:underline">
          Galería
        </Link>
        {' / '}
        <span aria-current="page" className="text-ink">
          Subir foto
        </span>
      </nav>
      <UploadPhotoForm />
    </section>
  );
}
