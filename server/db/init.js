import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import pool from './pool.js'

let client
try {
  client = await pool.connect()
  const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8')
  await client.query('BEGIN')
  await client.query(schema)
  await client.query('COMMIT')
  console.log('Database schema is ready (18 tables, starter catalog and achievements seeded).')
} catch (error) {
  if (client) await client.query('ROLLBACK').catch(() => {})
  console.error('Could not initialize database:', error.message)
  process.exitCode = 1
} finally {
  client?.release()
  await pool.end()
}

