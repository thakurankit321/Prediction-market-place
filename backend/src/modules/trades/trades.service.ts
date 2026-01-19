import { TradeRepository, CreateTradeInput } from '../../db/repositories/TradeRepository';
import { MarketRepository } from '../../db/repositories/MarketRepository';
import { PositionRepository } from '../../db/repositories/PositionRepository';
import { UserRepository } from '../../db/repositories/UserRepository';
import { withTransaction } from '../../db/connection';

export class TradesService {
    async getRecentTrades(limit: number = 50) {
        return TradeRepository.getRecentTrades(limit);
    }

    async getMarketTrades(marketId: number, limit: number = 50) {
        return TradeRepository.getMarketTrades(marketId, limit);
    }

    async getUserTrades(userId: number, limit: number = 50) {
        return TradeRepository.getUserTrades(userId, limit);
    }

    async placeTrade(input: Omit<CreateTradeInput, 'tx_hash' | 'block_number' | 'block_timestamp'>) {
        return withTransaction(async (client) => {
            // 1. Create dummy blockchain data for this simulation
            const tx_hash = '0x' + Math.random().toString(16).slice(2, 66).padEnd(64, '0');
            const block_number = 200000;
            const log_index = 0;
            const block_timestamp = new Date();

            const tradeInput: CreateTradeInput = {
                ...input,
                price: input.price.toString(),
                fee_amount: '0',
                tx_hash,
                log_index,
                block_number,
                block_timestamp
            };

            // 2. Create trade record
            const trade = await TradeRepository.create(tradeInput);

            // 3. Upsert position
            await PositionRepository.upsert({
                user_id: input.user_id,
                market_id: input.market_id,
                outcome_index: input.outcome_index,
                shares_delta: input.shares_amount,
                price: input.price.toString()
            });

            // 4. Update market volume
            await MarketRepository.updateVolume(input.market_id, input.collateral_amount);

            // 5. Update user volume
            await UserRepository.updateStats(input.user_id, input.collateral_amount, '0');

            return trade;
        });
    }
}
