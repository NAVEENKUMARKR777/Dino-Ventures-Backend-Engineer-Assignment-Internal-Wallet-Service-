const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');
const database = require('../database/database');

class WalletService {
    constructor() {
        this.systemUserId = 'system_treasury';
    }

    // Helper function to generate hash for idempotency key
    generateIdempotencyHash(key) {
        return crypto.createHash('sha256').update(key).digest('hex');
    }

    // Get asset by code
    async getAssetByCode(assetCode) {
        const asset = await database.get(
            'SELECT id, name, code FROM assets WHERE code = ?',
            [assetCode]
        );
        return asset;
    }

    // Get or create wallet for user and asset
    async getOrCreateWallet(userId, assetId) {
        let wallet = await database.get(
            'SELECT id, user_id, asset_id, balance, version FROM wallets WHERE user_id = ? AND asset_id = ?',
            [userId, assetId]
        );

        if (!wallet) {
            await database.run(
                'INSERT INTO wallets (user_id, asset_id, balance) VALUES (?, ?, 0)',
                [userId, assetId]
            );
            wallet = await database.get(
                'SELECT id, user_id, asset_id, balance, version FROM wallets WHERE user_id = ? AND asset_id = ?',
                [userId, assetId]
            );
        }

        return wallet;
    }

    // Check idempotency
    async checkIdempotency(idempotencyKey) {
        const keyHash = this.generateIdempotencyHash(idempotencyKey);
        const existing = await database.get(
            'SELECT transaction_id, response_data FROM idempotency_keys WHERE key_hash = ?',
            [keyHash]
        );

        if (existing) {
            return {
                isDuplicate: true,
                transactionId: existing.transaction_id,
                responseData: existing.response_data ? JSON.parse(existing.response_data) : null
            };
        }

        return { isDuplicate: false };
    }

    // Store idempotency response
    async storeIdempotencyResponse(idempotencyKey, transactionId, responseData) {
        const keyHash = this.generateIdempotencyHash(idempotencyKey);
        await database.run(
            'INSERT INTO idempotency_keys (key_hash, transaction_id, response_data) VALUES (?, ?, ?)',
            [keyHash, transactionId, JSON.stringify(responseData)]
        );
    }

    // Optimistic locking: update wallet balance with version check
    async updateWalletBalance(walletId, newBalance, expectedVersion) {
        const result = await database.run(
            'UPDATE wallets SET balance = ?, version = version + 1, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND version = ?',
            [newBalance, walletId, expectedVersion]
        );

        if (result.changes === 0) {
            throw new Error('Wallet balance update failed: version mismatch (concurrent modification)');
        }

        return { success: true, newVersion: expectedVersion + 1 };
    }

    // Create transaction with double-entry ledger
    async createTransaction(transactionId, type, metadata = {}) {
        const result = await database.run(
            'INSERT INTO transactions (transaction_id, type, status, metadata) VALUES (?, ?, ?, ?)',
            [transactionId, type, 'pending', JSON.stringify(metadata)]
        );

        return result.id;
    }

    // Create transaction entries (double-entry)
    async createTransactionEntries(transactionDbId, entries) {
        for (const entry of entries) {
            await database.run(
                'INSERT INTO transaction_entries (transaction_id, wallet_id, entry_type, amount, balance_after) VALUES (?, ?, ?, ?, ?)',
                [transactionDbId, entry.walletId, entry.entryType, entry.amount, entry.balanceAfter]
            );
        }
    }

    // Complete transaction
    async completeTransaction(transactionDbId) {
        await database.run(
            'UPDATE transactions SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            ['completed', transactionDbId]
        );
    }

    // Fail transaction
    async failTransaction(transactionDbId, reason) {
        await database.run(
            'UPDATE transactions SET status = ?, metadata = json_set(metadata, "$.error", ?), updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            ['failed', reason, transactionDbId]
        );
    }

    // Core transaction method with full ACID guarantees
    async executeTransaction(userId, assetCode, amount, type, idempotencyKey = null, metadata = {}) {
        const transactionId = uuidv4();
        let transactionDbId;

        try {
            // Check idempotency if key provided
            if (idempotencyKey) {
                const idempotencyCheck = await this.checkIdempotency(idempotencyKey);
                if (idempotencyCheck.isDuplicate) {
                    return idempotencyCheck.responseData;
                }
            }

            await database.beginTransaction();

            // Get asset
            const asset = await this.getAssetByCode(assetCode);
            if (!asset) {
                throw new Error(`Invalid asset code: ${assetCode}`);
            }

            // Get user wallet
            const userWallet = await this.getOrCreateWallet(userId, asset.id);
            
            // Get system wallet
            const systemWallet = await this.getOrCreateWallet(this.systemUserId, asset.id);

            // Validate amount
            if (amount <= 0) {
                throw new Error('Amount must be positive');
            }

            // Create transaction record
            transactionDbId = await this.createTransaction(transactionId, type, metadata);

            let entries = [];
            let userNewBalance = userWallet.balance;
            let systemNewBalance = systemWallet.balance;

            switch (type) {
                case 'topup':
                    // Credit user wallet, Debit system wallet
                    userNewBalance = parseFloat(userWallet.balance) + amount;
                    systemNewBalance = parseFloat(systemWallet.balance) - amount;

                    if (systemNewBalance < 0) {
                        throw new Error('Insufficient system balance for top-up');
                    }

                    entries = [
                        {
                            walletId: userWallet.id,
                            entryType: 'credit',
                            amount: amount,
                            balanceAfter: userNewBalance
                        },
                        {
                            walletId: systemWallet.id,
                            entryType: 'debit',
                            amount: amount,
                            balanceAfter: systemNewBalance
                        }
                    ];
                    break;

                case 'bonus':
                    // Credit user wallet, Debit system wallet
                    userNewBalance = parseFloat(userWallet.balance) + amount;
                    systemNewBalance = parseFloat(systemWallet.balance) - amount;

                    if (systemNewBalance < 0) {
                        throw new Error('Insufficient system balance for bonus');
                    }

                    entries = [
                        {
                            walletId: userWallet.id,
                            entryType: 'credit',
                            amount: amount,
                            balanceAfter: userNewBalance
                        },
                        {
                            walletId: systemWallet.id,
                            entryType: 'debit',
                            amount: amount,
                            balanceAfter: systemNewBalance
                        }
                    ];
                    break;

                case 'spend':
                    // Debit user wallet, Credit system wallet
                    userNewBalance = parseFloat(userWallet.balance) - amount;
                    systemNewBalance = parseFloat(systemWallet.balance) + amount;

                    if (userNewBalance < 0) {
                        throw new Error('Insufficient user balance for purchase');
                    }

                    entries = [
                        {
                            walletId: userWallet.id,
                            entryType: 'debit',
                            amount: amount,
                            balanceAfter: userNewBalance
                        },
                        {
                            walletId: systemWallet.id,
                            entryType: 'credit',
                            amount: amount,
                            balanceAfter: systemNewBalance
                        }
                    ];
                    break;

                default:
                    throw new Error(`Invalid transaction type: ${type}`);
            }

            // Update wallet balances with optimistic locking
            await this.updateWalletBalance(userWallet.id, userNewBalance, userWallet.version);
            await this.updateWalletBalance(systemWallet.id, systemNewBalance, systemWallet.version);

            // Create transaction entries
            await this.createTransactionEntries(transactionDbId, entries);

            // Complete transaction
            await this.completeTransaction(transactionDbId);

            await database.commit();

            const responseData = {
                success: true,
                transactionId: transactionId,
                userId: userId,
                assetCode: assetCode,
                amount: amount,
                type: type,
                newBalance: userNewBalance,
                timestamp: new Date().toISOString()
            };

            // Store idempotency response if key provided
            if (idempotencyKey) {
                await this.storeIdempotencyResponse(idempotencyKey, transactionDbId, responseData);
            }

            return responseData;

        } catch (error) {
            await database.rollback();
            
            if (transactionDbId) {
                try {
                    await this.failTransaction(transactionDbId, error.message);
                } catch (failError) {
                    console.error('Failed to mark transaction as failed:', failError);
                }
            }

            throw error;
        }
    }

    // Get user balance for specific asset
    async getBalance(userId, assetCode) {
        const asset = await this.getAssetByCode(assetCode);
        if (!asset) {
            throw new Error(`Invalid asset code: ${assetCode}`);
        }

        const wallet = await database.get(
            'SELECT balance FROM wallets WHERE user_id = ? AND asset_id = ?',
            [userId, asset.id]
        );

        return {
            userId: userId,
            assetCode: assetCode,
            balance: wallet ? parseFloat(wallet.balance) : 0
        };
    }

    // Get all balances for a user
    async getAllBalances(userId) {
        const balances = await database.all(`
            SELECT w.balance, a.code as asset_code, a.name as asset_name 
            FROM wallets w 
            JOIN assets a ON w.asset_id = a.id 
            WHERE w.user_id = ?
        `, [userId]);

        return balances.map(b => ({
            userId: userId,
            assetCode: b.asset_code,
            assetName: b.asset_name,
            balance: parseFloat(b.balance)
        }));
    }

    // Get transaction history
    async getTransactionHistory(userId, limit = 50, offset = 0) {
        const transactions = await database.all(`
            SELECT t.transaction_id, t.type, t.status, t.metadata, t.created_at,
                   te.entry_type, te.amount, te.balance_after,
                   a.code as asset_code
            FROM transactions t
            JOIN transaction_entries te ON t.id = te.transaction_id
            JOIN wallets w ON te.wallet_id = w.id
            JOIN assets a ON w.asset_id = a.id
            WHERE w.user_id = ?
            ORDER BY t.created_at DESC
            LIMIT ? OFFSET ?
        `, [userId, limit, offset]);

        return transactions;
    }
}

module.exports = new WalletService();
