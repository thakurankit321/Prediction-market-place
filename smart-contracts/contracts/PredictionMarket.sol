// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract PredictionMarket {
    struct Market {
        uint256 id;
        string title;
        uint256 endTime;
        bool resolved;
        uint8 outcome; // 0: No, 1: Yes (Binary for now)
        uint256 poolYes;
        uint256 poolNo;
    }

    struct Bet {
        uint256 amount;
        uint8 outcome; // 0: No, 1: Yes
        bool claimed;
    }

    address public admin;
    mapping(uint256 => Market) public markets;
    mapping(uint256 => mapping(address => mapping(uint8 => uint256))) public bets; // marketId -> user -> outcome -> amount
    uint256 public nextMarketId;

    event MarketCreated(uint256 indexed id, string title, uint256 endTime);
    event BetPlaced(uint256 indexed marketId, address indexed user, uint8 outcome, uint256 amount);
    event MarketResolved(uint256 indexed marketId, uint8 outcome);
    event RewardClaimed(uint256 indexed marketId, address indexed user, uint256 amount);

    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin can call this");
        _;
    }

    constructor() {
        admin = msg.sender;
    }

    function createMarket(string memory _title, uint256 _duration) external onlyAdmin {
        uint256 id = nextMarketId++;
        markets[id] = Market({
            id: id,
            title: _title,
            endTime: block.timestamp + _duration,
            resolved: false,
            outcome: 0,
            poolYes: 0,
            poolNo: 0
        });
        emit MarketCreated(id, _title, markets[id].endTime);
    }

    function placeBet(uint256 _marketId, uint8 _outcome) external payable {
        Market storage market = markets[_marketId];
        require(!market.resolved, "Market already resolved");
        require(block.timestamp < market.endTime, "Market betting period ended");
        require(_outcome <= 1, "Invalid outcome"); // 0 or 1
        require(msg.value > 0, "Bet amount must be greater than 0");

        if (_outcome == 1) {
            market.poolYes += msg.value;
        } else {
            market.poolNo += msg.value;
        }

        bets[_marketId][msg.sender][_outcome] += msg.value;
        emit BetPlaced(_marketId, msg.sender, _outcome, msg.value);
    }

    function resolveMarket(uint256 _marketId, uint8 _outcome) external onlyAdmin {
        Market storage market = markets[_marketId];
        require(!market.resolved, "Market already resolved");
        require(_outcome <= 1, "Invalid outcome");
        
        market.resolved = true;
        market.outcome = _outcome;
        emit MarketResolved(_marketId, _outcome);
    }

    function claimReward(uint256 _marketId) external {
        Market storage market = markets[_marketId];
        require(market.resolved, "Market not resolved yet");

        uint256 userBet = bets[_marketId][msg.sender][market.outcome];
        require(userBet > 0, "No winning bet");
        require(!isClaimed(_marketId, msg.sender, market.outcome), "Already claimed"); // Optimized verification needed

        // Simple reward logic: Share of Pool
        // Reward = (UserBet / WinningPool) * TotalPool
        uint256 winningPool = (market.outcome == 1) ? market.poolYes : market.poolNo;
        uint256 losingPool = (market.outcome == 1) ? market.poolNo : market.poolYes;
        uint256 totalPool = winningPool + losingPool;

        uint256 reward = (userBet * totalPool) / winningPool;

        // Mark as claimed by zeroing out the bet (simple re-entrancy protection pattern)
        bets[_marketId][msg.sender][market.outcome] = 0;

        payable(msg.sender).transfer(reward);
        emit RewardClaimed(_marketId, msg.sender, reward);
    }

    // Helper to check claim status (since we zero out bets, if it's 0 it's either not bet or claimed)
    // In a real app, use a separate mapping for 'claimed' status to distinguish.
    // For this simple version, we assume if bet > 0 it is unclaimed.
    function isClaimed(uint256 _marketId, address _user, uint8 _outcome) public view returns (bool) {
        return bets[_marketId][_user][_outcome] == 0;
    }
}
