"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.IndexerService = void 0;
const ethers_1 = require("ethers");
const db_1 = __importDefault(require("../../db"));
const RPC_URL = process.env.RPC_URL || 'http://127.0.0.1:8545';
const FACTORY_ADDRESS = process.env.FACTORY_ADDRESS || '';
// Minimal ABIs
const FACTORY_ABI = [
    "event MarketCreated(address indexed market, string title, bytes32 questionId)"
];
const MARKET_ABI = [
    "event LiquidityAdded(address indexed provider, uint256 amount, uint256 sharesMinted)",
    "event SharesBought(address indexed buyer, uint256 outcomeIndex, uint256 amountIn, uint256 sharesOut)",
    "event MarketResolved(uint256 winningOutcome)"
];
class IndexerService {
    constructor() {
        this.provider = new ethers_1.ethers.JsonRpcProvider(RPC_URL);
        this.factoryContract = new ethers_1.ethers.Contract(FACTORY_ADDRESS, FACTORY_ABI, this.provider);
    }
    async start() {
        console.log('Starting Indexer...');
        this.listenToFactory();
    }
    listenToFactory() {
        this.factoryContract.on('MarketCreated', async (marketAddress, title, questionId, event) => {
            console.log(`New Market: ${title} at ${marketAddress}`);
            try {
                // Insert into DB
                await db_1.default.query(`INSERT INTO markets (question_id, contract_address, title, resolution_timestamp, outcome_tokens)
                     VALUES ($1, $2, $3, NOW() + INTERVAL '1 hour', $4)
                     ON CONFLICT DO NOTHING`, [questionId, marketAddress, title, JSON.stringify(["NO", "YES"])]);
                // Start listening to the new market
                this.listenToMarket(marketAddress);
            }
            catch (err) {
                console.error('Error indexing market:', err);
            }
        });
    }
    listenToMarket(marketAddress) {
        const marketContract = new ethers_1.ethers.Contract(marketAddress, MARKET_ABI, this.provider);
        marketContract.on('SharesBought', async (buyer, outcomeIndex, amountIn, sharesOut, event) => {
            console.log(`Trade on ${marketAddress}: ${buyer} bought outcome ${outcomeIndex}`);
            // Log activity
            // Update positions
        });
        marketContract.on('MarketResolved', async (winningOutcome) => {
            console.log(`Market ${marketAddress} resolved to ${winningOutcome}`);
            // Update market status in DB
            await db_1.default.query(`UPDATE markets SET resolved = TRUE, winning_outcome = $1 WHERE contract_address = $2`, [winningOutcome, marketAddress]);
        });
    }
}
exports.IndexerService = IndexerService;
