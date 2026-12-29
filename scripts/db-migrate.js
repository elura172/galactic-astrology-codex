import { readFile } from 'node:fs/promises'
import { neon } from '@neondatabase/serverless'

const ifConfigured = process.argv.includes('--if-configured')
const databaseUrl =
  process.env.DATABASE_URL_UNPOOLED ||
  process.env.POSTGRES_URL_NON_POOLING ||
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL

if (!databaseUrl) {
  if (ifConfigured) {
    console.log('db:migrate skipped (DATABASE_URL not set in this environment).')
    process.exit(0)
  }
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

console.log(`db:migrate applied ${statements.length} idempotent DDL statements from 001_init.sql`)
