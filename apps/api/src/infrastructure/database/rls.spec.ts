import { readdirSync, readFileSync } from 'node:fs';

// Una tabla sin RLS queda abierta en la Data API pública de Supabase. Prisma no
// lo activa solo, así que esta prueba avisa cuando una tabla nueva se lo olvida.

const PRISMA_DIR = new URL('../../../prisma/', import.meta.url);

/** Nombre real de la tabla de cada modelo: el de @@map o, si no hay, el del modelo. */
function tablesOf(schema: string): string[] {
  const clean = schema.replace(/\/\/.*$/gm, '');
  return [...clean.matchAll(/^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm)].map(
    ([, model, body]) => body.match(/@@map\(\s*(?:name:\s*)?"([^"]+)"/)?.[1] ?? model,
  );
}

/** Recorre las migraciones en orden y devuelve las tablas que terminan con RLS activado. */
function protectedTables(migrations: string[]): Set<string> {
  const result = new Set<string>();
  const table = String.raw`(?:"?public"?\.)?"?(\w+)"?`;
  const statement = new RegExp(
    String.raw`ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:ONLY\s+)?${table}\s+(ENABLE|DISABLE)\s+ROW\s+LEVEL\s+SECURITY` +
      String.raw`|DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?${table}`,
    'gi',
  );
  for (const sql of migrations) {
    for (const [, altered, action, dropped] of withoutComments(sql).matchAll(statement)) {
      if (action?.toUpperCase() === 'ENABLE') result.add(altered);
      else result.delete(altered ?? dropped); // si se borra y se vuelve a crear, nace sin RLS
    }
  }
  return result;
}

const withoutComments = (sql: string) => sql.replace(/--.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');

const schema = readFileSync(new URL('schema.prisma', PRISMA_DIR), 'utf8');
const migrations = readdirSync(new URL('migrations/', PRISMA_DIR), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort()
  .map((name) => readFileSync(new URL(`migrations/${name}/migration.sql`, PRISMA_DIR), 'utf8'));

describe('RLS en las migraciones', () => {
  it('todas las tablas del schema tienen RLS activado', () => {
    const tables = tablesOf(schema);
    // Si esto falla, cambió el formato del schema y la prueba dejó de leer los modelos.
    expect(tables).toHaveLength(schema.match(/^model\s/gm)?.length ?? 0);
    expect(tables).toContain('models_3d');

    const enabled = protectedTables(migrations);
    const missing = tables.filter((name) => !enabled.has(name));
    expect(missing, 'Agregá ALTER TABLE "..." ENABLE ROW LEVEL SECURITY en la migración').toEqual([]);
  });

  it('también protege el historial de migraciones de Prisma, que no figura en el schema', () => {
    expect(protectedTables(migrations).has('_prisma_migrations')).toBe(true);
  });

  it('ninguna migración usa FORCE: dejaría a la API sin ver sus propios datos', () => {
    for (const sql of migrations) {
      expect(withoutComments(sql)).not.toMatch(/(?<!NO\s+)FORCE\s+ROW\s+LEVEL\s+SECURITY/i);
    }
  });

  it('detecta una tabla olvidada, desactivada, recreada o solo mencionada en un comentario', () => {
    const on = (name: string) => `ALTER TABLE "${name}" ENABLE ROW LEVEL SECURITY;`;
    expect(tablesOf('model Uno {\n  id String @id\n}\n\nmodel Dos {\n  id String @id\n\n  @@map("dos_tabla")\n}\n')).toEqual([
      'Uno',
      'dos_tabla',
    ]);
    expect([...protectedTables([on('a'), on('b')])]).toEqual(['a', 'b']);
    expect(protectedTables([on('a'), 'ALTER TABLE "a" DISABLE ROW LEVEL SECURITY;']).size).toBe(0);
    expect(protectedTables([on('a'), 'DROP TABLE "a"; CREATE TABLE "a" ("id" TEXT);']).size).toBe(0);
    expect(protectedTables([`-- ${on('a')}`]).size).toBe(0);
  });
});
