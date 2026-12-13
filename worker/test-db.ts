// Test helpers (bun test only).

/** A D1 stand-in for the usage table: take (INSERT ... RETURNING), count
 *  (SELECT) and give back (UPDATE), one at a time or in a batch. Counts
 *  the trips the Worker makes. */
export function fakeDb() {
  const rows = new Map<string, number>()
  const db = {
    rows,
    trips: 0,
    prepare(sql: string) {
      return {
        bind: (...args: unknown[]) => ({
          sql,
          args,
          run: () => (db.trips++, Promise.resolve(exec(sql, args))),
          first: () => (db.trips++, Promise.resolve(exec(sql, args)[0] ?? null)),
        }),
      }
    },
    batch: (stmts: { sql: string; args: unknown[] }[]) => (db.trips++, Promise.resolve(stmts.map((s) => ({ results: exec(s.sql, s.args) })))),
  }
  function exec(sql: string, args: unknown[]): { calls: number }[] {
    const k = `${args[0]}|${args[1]}`
    const n = rows.get(k) ?? 0
    if (sql.startsWith('INSERT')) {
      if (rows.has(k) && n >= (args[2] as number)) return []
      rows.set(k, n + 1)
      return [{ calls: n + 1 }]
    }
    if (sql.startsWith('UPDATE')) {
      rows.set(k, Math.max(0, n - 1))
      return []
    }
    if (sql.startsWith('SELECT calls')) return rows.has(k) ? [{ calls: n }] : []
    return []
  }
  return db
}

