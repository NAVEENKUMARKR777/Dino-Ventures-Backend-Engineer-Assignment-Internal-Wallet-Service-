const walletService = require('../services/walletService');

class WalletController {
    // Top-up endpoint
    async topUp(req, res) {
        try {
            const { userId, assetCode, amount, idempotencyKey } = req.body;

            if (!userId || !assetCode || !amount) {
                return res.status(400).json({
                    error: 'Missing required fields: userId, assetCode, amount'
                });
            }

            const result = await walletService.executeTransaction(
                userId,
                assetCode,
                parseFloat(amount),
                'topup',
                idempotencyKey,
                { source: 'payment_system' }
            );

            res.json(result);
        } catch (error) {
            console.error('Top-up error:', error);
            res.status(500).json({
                error: error.message,
                transactionId: null
            });
        }
    }

    // Bonus/incentive endpoint
    async addBonus(req, res) {
        try {
            const { userId, assetCode, amount, idempotencyKey, reason } = req.body;

            if (!userId || !assetCode || !amount) {
                return res.status(400).json({
                    error: 'Missing required fields: userId, assetCode, amount'
                });
            }

            const result = await walletService.executeTransaction(
                userId,
                assetCode,
                parseFloat(amount),
                'bonus',
                idempotencyKey,
                { reason: reason || 'system_bonus' }
            );

            res.json(result);
        } catch (error) {
            console.error('Bonus error:', error);
            res.status(500).json({
                error: error.message,
                transactionId: null
            });
        }
    }

    // Spend/purchase endpoint
    async spend(req, res) {
        try {
            const { userId, assetCode, amount, idempotencyKey, item } = req.body;

            if (!userId || !assetCode || !amount) {
                return res.status(400).json({
                    error: 'Missing required fields: userId, assetCode, amount'
                });
            }

            const result = await walletService.executeTransaction(
                userId,
                assetCode,
                parseFloat(amount),
                'spend',
                idempotencyKey,
                { item: item || 'unknown' }
            );

            res.json(result);
        } catch (error) {
            console.error('Spend error:', error);
            res.status(500).json({
                error: error.message,
                transactionId: null
            });
        }
    }

    // Get balance for specific asset
    async getBalance(req, res) {
        try {
            const { userId, assetCode } = req.params;

            if (!userId || !assetCode) {
                return res.status(400).json({
                    error: 'Missing required parameters: userId, assetCode'
                });
            }

            const balance = await walletService.getBalance(userId, assetCode);
            res.json(balance);
        } catch (error) {
            console.error('Get balance error:', error);
            res.status(500).json({
                error: error.message
            });
        }
    }

    // Get all balances for user
    async getAllBalances(req, res) {
        try {
            const { userId } = req.params;

            if (!userId) {
                return res.status(400).json({
                    error: 'Missing required parameter: userId'
                });
            }

            const balances = await walletService.getAllBalances(userId);
            res.json({
                userId: userId,
                balances: balances
            });
        } catch (error) {
            console.error('Get all balances error:', error);
            res.status(500).json({
                error: error.message
            });
        }
    }

    // Get transaction history
    async getTransactionHistory(req, res) {
        try {
            const { userId } = req.params;
            const { limit = 50, offset = 0 } = req.query;

            if (!userId) {
                return res.status(400).json({
                    error: 'Missing required parameter: userId'
                });
            }

            const history = await walletService.getTransactionHistory(
                userId,
                parseInt(limit),
                parseInt(offset)
            );

            res.json({
                userId: userId,
                transactions: history,
                pagination: {
                    limit: parseInt(limit),
                    offset: parseInt(offset)
                }
            });
        } catch (error) {
            console.error('Get transaction history error:', error);
            res.status(500).json({
                error: error.message
            });
        }
    }

    // Health check endpoint
    async healthCheck(req, res) {
        try {
            // Simple health check - could be expanded to check database connectivity
            res.json({
                status: 'healthy',
                timestamp: new Date().toISOString(),
                service: 'internal-wallet-service'
            });
        } catch (error) {
            res.status(500).json({
                status: 'unhealthy',
                error: error.message
            });
        }
    }
}

module.exports = new WalletController();
