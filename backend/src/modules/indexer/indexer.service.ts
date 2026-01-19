import { ethers } from 'ethers';
import db from '../../db';
import { BlockchainEventRepository } from '../../db/repositories/BlockchainEventRepository';

const RPC_URL = process.env.RPC_URL || 'https://polygon-rpc.com';
const CONTRACT_ADDRESS = process.env.CONTRACT_ADDRESS || '';
const START_BLOCK = parseInt(process.env.START_BLOCK || '0');

// Lazy load ABI to prevent startup crash if file doesn't exist
let PredictionMarketABI: any = null;
try {
    PredictionMarketABI = require('../contracts/PredictionMarket.json');
} catch (err) {
    console.warn('Contract ABI not found. Indexer will not be available.');
}

export class IndexerService {
    provider: ethers.JsonRpcProvider;
    contract: ethers.Contract | null = null;
    isRunning: boolean = false;

    constructor() {
        if (!PredictionMarketABI) {
            throw new Error('Contract ABI not found. Please copy PredictionMarket.json to backend/src/contracts/');
        }
        if (!CONTRACT_ADDRESS || CONTRACT_ADDRESS.length < 10) {
            throw new Error('CONTRACT_ADDRESS not configured in .env');
        }

        this.provider = new ethers.JsonRpcProvider(RPC_URL);
        this.contract = new ethers.Contract(CONTRACT_ADDRESS, PredictionMarketABI.abi, this.provider);
    }

    async start() {
        if (this.isRunning) {
            console.log('Indexer already running');
            return;
        }

        console.log('Starting Indexer...');
        console.log(`RPC: ${RPC_URL}`);
        console.log(`Contract: ${CONTRACT_ADDRESS}`);

        this.isRunning = true;

        // Sync historical events first
        await this.syncHistoricalEvents();

        // Then listen to new events
        this.listenToEvents();
    }

    async syncHistoricalEvents() {
        try {
            const latestBlock = await BlockchainEventRepository.getLatestBlockNumber();
            const fromBlock = latestBlock > 0 ? latestBlock + 1 : START_BLOCK;
            const currentBlock = await this.provider.getBlockNumber();

            console.log(`Syncing events from block ${fromBlock} to ${currentBlock}...`);

            // Fetch all events in batches
            const batchSize = 10000;
            for (let i = fromBlock; i <= currentBlock; i += batchSize) {
                const toBlock = Math.min(i + batchSize - 1, currentBlock);
                console.log(`Fetching events from ${i} to ${toBlock}...`);

                const events = await this.contract!.queryFilter('*', i, toBlock);

                for (const event of events) {
                    await this.processEvent(event);
                }
            }

            console.log('Historical sync complete');
        } catch (error) {
            console.error('Error syncing historical events:', error);
        }
    }

    listenToEvents() {
        console.log('Listening for new events...');

        // MarketCreated
        this.contract!.on('MarketCreated', async (id, title, endTime, event) => {
            console.log(`MarketCreated: ID=${id} Title="${title}"`);
            await this.processEvent(event);
        });

        // BetPlaced
        this.contract!.on('BetPlaced', async (marketId, user, outcome, amount, event) => {
            console.log(`BetPlaced: Market=${marketId} User=${user} Outcome=${outcome} Amount=${ethers.formatEther(amount)}`);
            await this.processEvent(event);
        });

        // MarketResolved
        this.contract!.on('MarketResolved', async (marketId, outcome, event) => {
            console.log(`MarketResolved: Market=${marketId} Outcome=${outcome}`);
            await this.processEvent(event);
        });

        // RewardClaimed
        this.contract!.on('RewardClaimed', async (marketId, user, amount, event) => {
            console.log(`RewardClaimed: Market=${marketId} User=${user} Amount=${ethers.formatEther(amount)}`);
            await this.processEvent(event);
        });
    }

    async processEvent(event: ethers.EventLog | ethers.Log) {
        try {
            const block = await event.getBlock();
            const eventLog = event as ethers.EventLog;

            // Store in blockchain_events table
            await BlockchainEventRepository.create({
                event_name: eventLog.eventName || 'Unknown',
                contract_address: CONTRACT_ADDRESS,
                tx_hash: event.transactionHash,
                log_index: event.index,
                block_number: event.blockNumber,
                block_timestamp: new Date(block.timestamp * 1000),
                event_data: {
                    args: eventLog.args ? Object.fromEntries(
                        Object.entries(eventLog.args).filter(([key]) => isNaN(Number(key)))
                    ) : {},
                    topics: event.topics
                }
            });

            // Process specific event types
            await this.handleEventType(eventLog);
        } catch (error: any) {
            console.error('Error processing event:', error.message);
        }
    }

    async handleEventType(event: ethers.EventLog) {
        const eventName = event.eventName;

        switch (eventName) {
            case 'MarketCreated':
                await this.handleMarketCreated(event);
                break;
            case 'BetPlaced':
                await this.handleBetPlaced(event);
                break;
            case 'MarketResolved':
                await this.handleMarketResolved(event);
                break;
            case 'RewardClaimed':
                await this.handleRewardClaimed(event);
                break;
        }
    }

    async handleMarketCreated(event: ethers.EventLog) {
        const { id, title, endTime } = event.args as any;

        try {
            await db.query(
                `INSERT INTO markets (id, title, description, resolution_timestamp, outcome_tokens, resolved, contract_address)
                 VALUES ($1, $2, $3, to_timestamp($4), $5, $6, $7)
                 ON CONFLICT (id) DO UPDATE SET
                    title = EXCLUDED.title,
                    resolution_timestamp = EXCLUDED.resolution_timestamp`,
                [
                    id.toString(),
                    title,
                    `Market created on-chain`,
                    endTime.toString(),
                    JSON.stringify(['No', 'Yes']),
                    false,
                    CONTRACT_ADDRESS
                ]
            );
        } catch (error) {
            console.error('Error handling MarketCreated:', error);
        }
    }

    async handleBetPlaced(event: ethers.EventLog) {
        const { marketId, user, outcome, amount } = event.args as any;

        try {
            const block = await event.getBlock();

            // Insert trade record
            await db.query(
                `INSERT INTO trades (
                    market_id, user_id, outcome_index, shares_amount, 
                    collateral_amount, price, fee_amount, tx_hash, 
                    log_index, block_number, block_timestamp
                )
                SELECT $1, u.id, $2, $3, $3, '0.5', '0', $4, $5, $6, to_timestamp($7)
                FROM users u WHERE u.wallet_address = $8
                ON CONFLICT DO NOTHING`,
                [
                    marketId.toString(),
                    outcome.toString(),
                    ethers.formatEther(amount),
                    event.transactionHash,
                    event.index,
                    event.blockNumber,
                    block.timestamp.toString(),
                    user.toLowerCase()
                ]
            );

            // Update or create user if not exists
            await db.query(
                `INSERT INTO users (wallet_address, username)
                 VALUES ($1, $2)
                 ON CONFLICT (wallet_address) DO NOTHING`,
                [user.toLowerCase(), user.substring(0, 10)]
            );
        } catch (error) {
            console.error('Error handling BetPlaced:', error);
        }
    }

    async handleMarketResolved(event: ethers.EventLog) {
        const { marketId, outcome } = event.args as any;

        try {
            await db.query(
                `UPDATE markets 
                 SET resolved = true, winning_outcome = $1
                 WHERE id = $2`,
                [outcome.toString(), marketId.toString()]
            );
        } catch (error) {
            console.error('Error handling MarketResolved:', error);
        }
    }

    async handleRewardClaimed(event: ethers.EventLog) {
        console.log('RewardClaimed event processed (no DB action needed)');
    }

    stop() {
        console.log('Stopping Indexer...');
        this.contract!.removeAllListeners();
        this.isRunning = false;
    }
}

