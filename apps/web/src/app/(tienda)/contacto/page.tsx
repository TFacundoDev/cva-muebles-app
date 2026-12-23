import type { Metadata } from 'next';
import { getSettings } from '@/modules/store/services/store.server';
import { ContactView } from '@/modules/store/views/contact-view';

export const metadata: Metadata = {
  title: 'Contacto',
  description: 'Visitá nuestro taller de muebles de madera en Corrientes o escribinos por WhatsApp.',
};

export default async function ContactPage() {
  const settings = await getSettings();
  return <ContactView settings={settings} />;
}
