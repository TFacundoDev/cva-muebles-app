-- Seguridad por filas (RLS) en todas las tablas de la aplicación.
--
-- Supabase publica las tablas del esquema "public" en su Data API, y la clave
-- para llamarla es pública (viaja en la web). La web nunca habla directo con
-- Postgres: todo pasa por nuestra API. Con RLS activado y sin ninguna política,
-- la Data API no devuelve ni deja escribir ninguna fila.
--
-- A nuestra API no la afecta: se conecta con el usuario dueño de las tablas, y
-- al dueño no se le aplica RLS. Por eso NO hay que usar FORCE ROW LEVEL SECURITY:
-- se lo aplicaría también al dueño y la API dejaría de ver los datos.
--
-- Toda tabla nueva tiene que activarlo en su migración (lo controla rls.spec.ts).

-- EnableRLS
ALTER TABLE "categories" ENABLE ROW LEVEL SECURITY;

-- EnableRLS
ALTER TABLE "products" ENABLE ROW LEVEL SECURITY;

-- EnableRLS
ALTER TABLE "product_images" ENABLE ROW LEVEL SECURITY;

-- EnableRLS
ALTER TABLE "models_3d" ENABLE ROW LEVEL SECURITY;

-- EnableRLS
ALTER TABLE "profiles" ENABLE ROW LEVEL SECURITY;

-- EnableRLS
ALTER TABLE "gallery_posts" ENABLE ROW LEVEL SECURITY;

-- EnableRLS
ALTER TABLE "settings" ENABLE ROW LEVEL SECURITY;

-- EnableRLS
ALTER TABLE "favorites" ENABLE ROW LEVEL SECURITY;

-- El historial de migraciones de Prisma también está en "public". Sin RLS, desde
-- la Data API se podría borrar, y el próximo despliegue fallaría al migrar.
-- IF EXISTS: no existe en la base temporal que usa "prisma migrate dev".
-- EnableRLS
ALTER TABLE IF EXISTS "_prisma_migrations" ENABLE ROW LEVEL SECURITY;
