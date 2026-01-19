import db from '../../db';

export class MarketsService {
    async getAllMarkets() {
        const res = await db.query(
            `SELECT * FROM markets ORDER BY created_at DESC LIMIT 50`
        );
        return res.rows;
    }

    async getMarketById(id: number) {
        const res = await db.query(
            `SELECT * FROM markets WHERE id = $1`,
            [id]
        );
        return res.rows[0];
    }

    async createMarket(data: any) {
        const { questionId, contractAddress, title, description, resolutionTimestamp, outcomeTokens } = data;
        const res = await db.query(
            `INSERT INTO markets (question_id, contract_address, title, description, resolution_timestamp, outcome_tokens)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
            [questionId, contractAddress, title, description, resolutionTimestamp, JSON.stringify(outcomeTokens)]
        );
        return res.rows[0];
    }
}
