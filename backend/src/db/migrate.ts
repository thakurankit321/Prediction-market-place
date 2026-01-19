import fs from 'fs';
import path from 'path';
import { query, withTransaction } from './connection';

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

async function ensureMigrationTable() {
    await query(`
        CREATE TABLE IF NOT EXISTS migrations (
            id SERIAL PRIMARY KEY,
            name VARCHAR(255) NOT NULL UNIQUE,
            executed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
    `);
}

async function getExecutedMigrations(): Promise<string[]> {
    const rows = await query('SELECT name FROM migrations ORDER BY id ASC');
    return (rows.rows as any[]).map(r => r.name);
}

async function migrate() {
    await ensureMigrationTable();
    const executed = await getExecutedMigrations();
    const files = fs.readdirSync(MIGRATIONS_DIR)
        .filter(f => f.endsWith('.sql'))
        .sort();

    for (const file of files) {
        if (!executed.includes(file)) {
            console.log(`Executing migration: ${file}`);
            const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');

            await withTransaction(async (client) => {
                await client.query(sql);
                await client.query('INSERT INTO migrations (name) VALUES ($1)', [file]);
            });
            console.log(`Completed migration: ${file}`);
        }
    }
}

async function status() {
    await ensureMigrationTable();
    const executed = await getExecutedMigrations();
    const files = fs.readdirSync(MIGRATIONS_DIR)
        .filter(f => f.endsWith('.sql'))
        .sort();

    console.log('\nMigration Status:');
    console.log('-----------------');
    for (const file of files) {
        const status = executed.includes(file) ? '[X] EXECUTED' : '[ ] PENDING ';
        console.log(`${status} - ${file}`);
    }
    console.log('');
}

const command = process.argv[2];

async function main() {
    try {
        if (command === 'migrate') {
            await migrate();
        } else if (command === 'status') {
            await status();
        } else if (command === 'rollback') {
            console.warn('Rollback is not implemented yet in this simple script.');
        } else {
            console.log('Usage: ts-node migrate.ts [migrate|status|rollback]');
        }
    } catch (error) {
        console.error('Migration failed:', error);
        process.exit(1);
    }
}

main();
