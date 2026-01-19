"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.initDb = exports.query = void 0;
const pg_1 = require("pg");
const dotenv_1 = __importDefault(require("dotenv"));
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
dotenv_1.default.config();
const poolConfig = process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL }
    : {
        user: process.env.DB_USER || 'app_user',
        host: process.env.DB_HOST || 'localhost',
        database: process.env.DB_NAME || 'prediction_market',
        password: process.env.DB_PASSWORD || 'change_me_in_production',
        port: parseInt(process.env.DB_PORT || '5432'),
    };
const pool = new pg_1.Pool(poolConfig);
const query = (text, params) => pool.query(text, params);
exports.query = query;
const initDb = async () => {
    try {
        const schemaPath = path_1.default.join(__dirname, 'schema.sql');
        const schema = fs_1.default.readFileSync(schemaPath, 'utf8');
        await (0, exports.query)(schema);
        console.log('Database initialized successfully');
    }
    catch (err) {
        console.error('Error initializing database:', err);
    }
};
exports.initDb = initDb;
exports.default = {
    query: exports.query,
    initDb: exports.initDb,
    pool
};
