-- Seed data for Internal Wallet Service

-- Insert asset types
INSERT OR IGNORE INTO assets (name, code, description) VALUES 
('Gold Coins', 'GOLD', 'Primary gaming currency'),
('Diamonds', 'DIAMOND', 'Premium currency for special items'),
('Loyalty Points', 'LOYALTY', 'Reward points for user engagement');

-- Insert system wallets (Treasury)
INSERT OR IGNORE INTO wallets (user_id, asset_id, balance) VALUES 
('system_treasury', 1, 1000000),  -- 1M Gold Coins
('system_treasury', 2, 100000),   -- 100K Diamonds  
('system_treasury', 3, 500000);   -- 500K Loyalty Points

-- Insert user wallets with initial balances
INSERT OR IGNORE INTO wallets (user_id, asset_id, balance) VALUES 
('user_001', 1, 1000),    -- User 1: 1000 Gold Coins
('user_001', 2, 50),      -- User 1: 50 Diamonds
('user_001', 3, 500),     -- User 1: 500 Loyalty Points
('user_002', 1, 500),     -- User 2: 500 Gold Coins
('user_002', 2, 25),      -- User 2: 25 Diamonds
('user_002', 3, 250);     -- User 2: 250 Loyalty Points

-- Insert some sample transactions for demonstration
INSERT OR IGNORE INTO transactions (transaction_id, type, status, metadata) VALUES 
('sample_topup_001', 'topup', 'completed', '{"user_id": "user_001", "amount": 100, "asset_code": "GOLD"}'),
('sample_bonus_001', 'bonus', 'completed', '{"user_id": "user_001", "amount": 50, "asset_code": "LOYALTY", "reason": "referral_bonus"}'),
('sample_spend_001', 'spend', 'completed', '{"user_id": "user_002", "amount": 25, "asset_code": "GOLD", "item": "sword"}');

-- Insert corresponding transaction entries (double-entry ledger)
INSERT OR IGNORE INTO transaction_entries (transaction_id, wallet_id, entry_type, amount, balance_after) VALUES 
-- Top-up transaction: Credit user wallet, Debit system treasury
(1, (SELECT id FROM wallets WHERE user_id = 'user_001' AND asset_id = 1), 'credit', 100, 1100),
(1, (SELECT id FROM wallets WHERE user_id = 'system_treasury' AND asset_id = 1), 'debit', 100, 999900),

-- Bonus transaction: Credit user wallet, Debit system treasury  
(2, (SELECT id FROM wallets WHERE user_id = 'user_001' AND asset_id = 3), 'credit', 50, 550),
(2, (SELECT id FROM wallets WHERE user_id = 'system_treasury' AND asset_id = 3), 'debit', 50, 499950),

-- Spend transaction: Debit user wallet, Credit system treasury
(3, (SELECT id FROM wallets WHERE user_id = 'user_002' AND asset_id = 1), 'debit', 25, 475),
(3, (SELECT id FROM wallets WHERE user_id = 'system_treasury' AND asset_id = 1), 'credit', 25, 999925);
