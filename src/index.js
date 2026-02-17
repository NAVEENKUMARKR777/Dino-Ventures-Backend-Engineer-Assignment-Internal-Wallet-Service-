require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const database = require('./database/database');
const walletRoutes = require('./routes/walletRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet()); // Security headers
app.use(cors()); // Enable CORS
app.use(express.json({ limit: '10mb' })); // Parse JSON bodies
app.use(express.urlencoded({ extended: true }));

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // Limit each IP to 100 requests per windowMs
    message: {
        error: 'Too many requests from this IP, please try again later.'
    }
});
app.use('/api/', limiter);

// Routes
app.use('/api/wallet', walletRoutes);

// Root endpoint
app.get('/', (req, res) => {
    res.json({
        service: 'Internal Wallet Service',
        version: '1.0.0',
        status: 'running',
        endpoints: {
            transactions: {
                topup: 'POST /api/wallet/topup',
                bonus: 'POST /api/wallet/bonus',
                spend: 'POST /api/wallet/spend'
            },
            balances: {
                single: 'GET /api/wallet/balance/:userId/:assetCode',
                all: 'GET /api/wallet/balances/:userId'
            },
            history: 'GET /api/wallet/history/:userId',
            health: 'GET /api/wallet/health'
        }
    });
});

// 404 handler
app.use('*', (req, res) => {
    res.status(404).json({
        error: 'Endpoint not found',
        path: req.originalUrl,
        availableEndpoints: '/api/wallet/*'
    });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    res.status(500).json({
        error: 'Internal server error',
        transactionId: null
    });
});

// Graceful shutdown
process.on('SIGTERM', async () => {
    console.log('SIGTERM received, shutting down gracefully');
    await database.close();
    process.exit(0);
});

process.on('SIGINT', async () => {
    console.log('SIGINT received, shutting down gracefully');
    await database.close();
    process.exit(0);
});

// Start server
async function startServer() {
    try {
        // Connect to database
        await database.connect();
        console.log('Database connected successfully');

        // Start HTTP server
        app.listen(PORT, () => {
            console.log(`Internal Wallet Service running on port ${PORT}`);
            console.log(`API documentation available at http://localhost:${PORT}`);
            console.log(`Health check: http://localhost:${PORT}/api/wallet/health`);
        });
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
}

// Start the server
if (require.main === module) {
    startServer();
}

module.exports = app;
