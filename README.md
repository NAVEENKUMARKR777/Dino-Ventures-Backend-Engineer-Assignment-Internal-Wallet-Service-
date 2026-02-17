# Internal Wallet Service

A robust, high-performance wallet service for gaming platforms and loyalty rewards systems. This service manages virtual credits/points with ACID transaction guarantees, concurrency control, and auditability.

## 🚀 Features

- **ACID Transactions**: Full transaction integrity with SQLite
- **Concurrency Control**: Optimistic locking with version-based updates
- **Idempotency**: Prevent duplicate transactions with idempotency keys
- **Double-Entry Ledger**: Complete audit trail for all transactions
- **RESTful API**: Clean, well-documented endpoints
- **Rate Limiting**: Built-in protection against abuse
- **Health Monitoring**: Service health checks

## 📋 Requirements

- Node.js 14+ 
- SQLite3
- npm or yarn

## 🛠 Technology Stack

**Backend**: Node.js with Express.js  
**Database**: SQLite3 with ACID transactions  
**Architecture**: Service-oriented with layered design  
**Concurrency**: Optimistic locking with version control  
**Audit**: Double-entry ledger system  

### Why This Stack?

- **Node.js**: Fast I/O operations, excellent for high-traffic APIs
- **SQLite**: Lightweight, file-based, ACID-compliant, perfect for closed-loop systems
- **Double-Entry Ledger**: Ensures every transaction is balanced and auditable
- **Optimistic Locking**: High performance under concurrent load without blocking

## 📦 Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd internal-wallet-service
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up the database**
   ```bash
   npm run setup
   ```

4. **Seed initial data**
   ```bash
   npm run seed
   ```

5. **Start the service**
   ```bash
   # Development
   npm run dev
   
   # Production
   npm start
   ```

The service will start on `http://localhost:3000`

## 🗄 Database Schema

The service uses a relational schema with the following key tables:

- **assets**: Defines virtual currency types (Gold Coins, Diamonds, etc.)
- **wallets**: User wallet balances with version control
- **transactions**: Transaction records with metadata
- **transaction_entries**: Double-entry ledger entries
- **idempotency_keys**: Prevents duplicate transactions

## 🔧 API Endpoints

### Transactions

#### Top-up (Purchase)
```bash
POST /api/wallet/topup
Content-Type: application/json

{
  "userId": "user_001",
  "assetCode": "GOLD",
  "amount": 100,
  "idempotencyKey": "unique-request-id"
}
```

#### Bonus/Incentive
```bash
POST /api/wallet/bonus
Content-Type: application/json

{
  "userId": "user_001", 
  "assetCode": "LOYALTY",
  "amount": 50,
  "idempotencyKey": "unique-request-id",
  "reason": "referral_bonus"
}
```

#### Spend/Purchase
```bash
POST /api/wallet/spend
Content-Type: application/json

{
  "userId": "user_001",
  "assetCode": "GOLD", 
  "amount": 25,
  "idempotencyKey": "unique-request-id",
  "item": "sword"
}
```

### Balances

#### Get Single Balance
```bash
GET /api/wallet/balance/:userId/:assetCode
```

#### Get All Balances
```bash
GET /api/wallet/balances/:userId
```

### History

#### Transaction History
```bash
GET /api/wallet/history/:userId?limit=50&offset=0
```

### Health Check

#### Service Health
```bash
GET /api/wallet/health
```

## 🔄 Concurrency Strategy

### Optimistic Locking
- Each wallet has a `version` field that increments on updates
- Updates include expected version in WHERE clause
- Failed updates indicate concurrent modification

### ACID Transactions
- All operations use database transactions
- Either complete successfully or rollback entirely
- Prevents partial updates and data corruption

### Deadlock Avoidance
- Consistent table access order
- Short-lived transactions
- Immediate rollback on errors

## 📊 Initial Data

The seed script creates:

### Assets
- **Gold Coins (GOLD)**: Primary gaming currency
- **Diamonds (DIAMOND)**: Premium currency
- **Loyalty Points (LOYALTY)**: Reward points

### Users
- **user_001**: 1000 GOLD, 50 DIAMOND, 500 LOYALTY
- **user_002**: 500 GOLD, 25 DIAMOND, 250 LOYALTY

### System Treasury
- Holds system funds for issuing bonuses and processing purchases

## 🧪 Testing

Run the test suite:
```bash
npm test
```

## 📝 Response Format

### Success Response
```json
{
  "success": true,
  "transactionId": "uuid",
  "userId": "user_001",
  "assetCode": "GOLD",
  "amount": 100,
  "type": "topup",
  "newBalance": 1100,
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

### Error Response
```json
{
  "error": "Insufficient user balance for purchase",
  "transactionId": null
}
```

## 🔒 Security Features

- **Rate Limiting**: 100 requests per 15 minutes per IP
- **Input Validation**: All inputs validated and sanitized
- **SQL Injection Protection**: Parameterized queries
- **CORS**: Configurable cross-origin resource sharing
- **Security Headers**: Helmet.js for security headers

## 🐳 Docker (Optional)

Build and run with Docker:
```bash
docker build -t internal-wallet-service .
docker run -p 3000:3000 internal-wallet-service
```

Or use docker-compose:
```bash
docker-compose up
```

## 📈 Performance Considerations

- **Connection Pooling**: Single SQLite connection with proper queueing
- **Indexes**: Strategic database indexes for common queries
- **Optimistic Locking**: High concurrency without blocking
- **Lightweight**: Minimal overhead, fast response times

## 🚨 Error Handling

The service handles:
- Database connection errors
- Concurrent modification conflicts
- Invalid input data
- Insufficient balances
- System failures

All errors are logged and returned with appropriate HTTP status codes.

## 📞 Support

For issues or questions:
- Check logs for detailed error messages
- Verify database setup and seeding
- Ensure proper request format
- Check idempotency key uniqueness

## 📄 License

MIT License - see LICENSE file for details.
