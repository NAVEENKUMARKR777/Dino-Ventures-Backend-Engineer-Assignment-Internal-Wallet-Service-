const express = require('express');
const walletController = require('../controllers/walletController');

const router = express.Router();

// Transaction endpoints
router.post('/topup', walletController.topUp);
router.post('/bonus', walletController.addBonus);
router.post('/spend', walletController.spend);

// Balance endpoints
router.get('/balance/:userId/:assetCode', walletController.getBalance);
router.get('/balances/:userId', walletController.getAllBalances);

// Transaction history
router.get('/history/:userId', walletController.getTransactionHistory);

// Health check
router.get('/health', walletController.healthCheck);

module.exports = router;
