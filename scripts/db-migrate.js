import { readFile } from 'node:fs/promises'
import { neon } from '@neondatabase/serverless'

const databaseUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL
if (!databaseUrl) {
  console.error('Missing DATABASE_URL (or POSTGRES_URL) environment variable.')
  process.exit(1)
}

const sql = neon(databaseUrl)
const migrationPath = new URL('../db/migrations/001_init.sql', import.meta.url)
const rawSql = await readFile(migrationPath, 'utf8')

// Execute each DDL statement sequentially (Neon HTTP driver expects single statements per call)
const statements = rawSql
  .split(/;\s*(?:\r?\n|$)/)
  .map(s => s.replace(/^\s*--.*$/gm, '').trim())
  .filter(Boolean)

for (const statement of statements) {
  await sql.query(statement)
}

console.log(`Applied ${statements.length} DDL statements from 001_init.sql`)
