import { buildWhatsAppLink, DEFAULT_SETTINGS } from '@cva/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { getSettings } from '@/modules/store/services/store.server';
import { orWhenDown } from '@/shared/api/server-client';

export const metadata: Metadata = {
  title: 'Privacidad',
  description: 'Qué datos guardamos, para qué, dónde y cómo borrarlos.',
};

// COMPLETAR antes de publicar: no salen de los ajustes del local.
const LEGAL_NAME = '[COMPLETAR: nombre y apellido o razón social, y CUIT]';
const CONTACT_EMAIL = '[COMPLETAR: email de contacto]';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-serif text-[24px] leading-tight text-ink">{title}</h2>
      {children}
    </section>
  );
}

const list = 'flex list-disc flex-col gap-2 pl-5';

export default async function PrivacyPage() {
  const settings = await orWhenDown(getSettings(), DEFAULT_SETTINGS);
  const address = [settings.address, settings.city].filter(Boolean).join(', ');
  const whatsappLink = buildWhatsAppLink(settings.whatsappNumber, 'Hola, tengo una consulta sobre mis datos.');

  return (
    <article className="wrap flex max-w-[760px] flex-col gap-8 pt-8 text-[16px] leading-relaxed text-muted md:pt-12">
      <header className="flex flex-col gap-3">
        <span className="eyebrow">Privacidad</span>
        <h1 className="font-serif text-[34px] leading-tight text-ink md:text-[46px]">Política de privacidad</h1>
        <p>
          {settings.storeName} es la vidriera de un taller de muebles de madera. Acá te contamos, sin vueltas, qué
          datos tuyos guardamos y cómo borrarlos.
        </p>
      </header>

      <Section title="Quién es responsable">
        <p>
          {LEGAL_NAME} ({settings.storeName}){address && `, ${address}`}. Contacto: {CONTACT_EMAIL}
          {whatsappLink && (
            <>
              {' o '}
              <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className="text-acc underline">
                WhatsApp +{settings.whatsappNumber}
              </a>
            </>
          )}
          .
        </p>
      </Section>

      <Section title="Qué guardamos">
        <p>Podés mirar el catálogo sin cuenta. Si ingresás con Google, guardamos:</p>
        <ul className={list}>
          <li>Tu nombre y tu email de Google (el nombre lo podés cambiar).</li>
          <li>La foto de perfil, si subís una. El servicio de ingreso también recibe la de tu cuenta de Google.</li>
          <li>Los muebles que marcás como favoritos.</li>
          <li>Las fotos que subís a la galería, con su comentario y el mueble al que corresponden.</li>
        </ul>
        <p>
          Antes de guardar tus fotos las volvemos a generar, sin los datos ocultos del archivo (como la ubicación). En
          tu navegador queda guardada la sesión, para que no tengas que ingresar cada vez.
        </p>
      </Section>

      <Section title="Para qué los usamos">
        <ul className={list}>
          <li>Para que tengas tu cuenta y tus favoritos.</li>
          <li>
            Para mostrar tus fotos en la galería, solo si las aprobamos. Ahí se ven tu primer nombre, tu foto de perfil
            y el comentario.
          </li>
        </ul>
        <p>No vendemos tus datos ni los usamos para publicidad.</p>
      </Section>

      <Section title="Las ventas se hacen por WhatsApp">
        <p>
          En este sitio no se compra ni se paga: no pedimos tarjetas ni datos de facturación. Si nos consultás, la
          conversación sigue por WhatsApp, que tiene su propia política de privacidad.
        </p>
      </Section>

      <Section title="Dónde quedan">
        <ul className={list}>
          <li>Supabase: la base de datos y el ingreso con Google.</li>
          <li>Cloudflare R2: las fotos.</li>
          <li>Vercel y Fly.io (con Netlify y Render de respaldo): el alojamiento del sitio.</li>
        </ul>
        <p>
          Son proveedores que pueden tener sus servidores fuera de Argentina. Como cualquier sitio, registran datos
          técnicos de las visitas, como la dirección IP. Hacemos copias de respaldo de la base una vez por semana y
          conservamos las últimas ocho, así que un dato borrado puede seguir en una copia hasta que la reemplacen las
          nuevas.
        </p>
      </Section>

      <Section title="Cómo borrar todo">
        <ul className={list}>
          <li>Una foto: en Mi cuenta, pestaña «Mis fotos», botón «Eliminar».</li>
          <li>
            Todo: en{' '}
            <Link href="/mi-cuenta" className="text-acc underline">
              Mi cuenta
            </Link>
            , pestaña «Mi perfil», «Eliminar mi cuenta». Se borran al momento tu perfil, favoritos, fotos y avatar, sin
            pedirle permiso a nadie.
          </li>
        </ul>
        <p>
          Esa baja borra los datos de la tienda, pero no el registro de ingreso con Google en Supabase (tu email, nombre
          y foto de Google). Si querés que también lo eliminemos, escribinos a {CONTACT_EMAIL}. Si volvés a ingresar, se
          crea una cuenta nueva y vacía. Lo mismo pasa si seguías con la sesión abierta en otro dispositivo y la usás
          dentro de la hora siguiente: cerrala ahí también.
        </p>
      </Section>

      <Section title="Tus derechos">
        <p>
          Según la Ley 25.326 de Protección de los Datos Personales podés pedir acceso a tus datos, corregirlos,
          actualizarlos o suprimirlos, escribiendo a {CONTACT_EMAIL}. El acceso es gratuito cada seis meses, o antes si
          tenés un interés legítimo.
        </p>
        <p>
          La Agencia de Acceso a la Información Pública (AAIP), órgano de control de la Ley 25.326, atiende las
          denuncias y reclamos de quienes vean afectados sus derechos por incumplimiento de las normas de protección de
          datos personales:{' '}
          <a
            href="https://www.argentina.gob.ar/aaip"
            target="_blank"
            rel="noopener noreferrer"
            className="text-acc underline"
          >
            argentina.gob.ar/aaip
          </a>
          .
        </p>
      </Section>
    </article>
  );
}
