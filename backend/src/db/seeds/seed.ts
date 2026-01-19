import fs from 'fs';
import path from 'path';
import { withTransaction } from '../connection';

const SEEDS_DIR = __dirname;

async function seed() {
    const files = fs.readdirSync(SEEDS_DIR)
        .filter(f => f.endsWith('.sql'))
        .sort();

    for (const file of files) {
        console.log(`Executing seed: ${file}`);
        const sql = fs.readFileSync(path.join(SEEDS_DIR, file), 'utf8');

        await withTransaction(async (client) => {
            await client.query(sql);
        });
        console.log(`Completed seed: ${file}`);
    }
}

async function main() {
    try {
        await seed();
    } catch (error) {
        console.error('Seeding failed:', error);
        process.exit(1);
    }
}

main();
