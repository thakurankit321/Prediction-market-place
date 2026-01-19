import { Pool } from 'pg';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();

const poolConfig = process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL }
    : {
        user: process.env.DB_USER || 'app_user',
        host: process.env.DB_HOST || 'localhost',
        database: process.env.DB_NAME || 'prediction_market',
        password: process.env.DB_PASSWORD || 'change_me_in_production',
        port: parseInt(process.env.DB_PORT || '5432'),
    };

const pool = new Pool(poolConfig);

export const query = (text: string, params?: any[]) => pool.query(text, params);

export const initDb = async () => {
    try {
        const schemaPath = path.join(__dirname, 'schema.sql');
        const schema = fs.readFileSync(schemaPath, 'utf8');
        await query(schema);
        console.log('Database initialized successfully');
    } catch (err) {
        console.error('Error initializing database:', err);
    }
};

export default {
    query,
    initDb,
    pool
};
