const fs = require('fs');
const path = require('path');
const database = require('./database');

async function seedDatabase() {
    try {
        console.log('Seeding database...');
        
        await database.connect();
        
        // Read and execute seed data
        const seedPath = path.join(__dirname, 'seed.sql');
        const seedData = fs.readFileSync(seedPath, 'utf8');
        await database.exec(seedData);
        
        console.log('Database seeded successfully');
        
        // Display some sample data
        const wallets = await database.all(`
            SELECT w.*, a.name as asset_name, a.code as asset_code 
            FROM wallets w 
            JOIN assets a ON w.asset_id = a.id 
            ORDER BY w.user_id, w.asset_id
        `);
        
        console.log('\n=== Initial Wallet Balances ===');
        wallets.forEach(wallet => {
            console.log(`${wallet.user_id}: ${wallet.balance} ${wallet.asset_code} (${wallet.asset_name})`);
        });
        
        await database.close();
        
    } catch (error) {
        console.error('Error seeding database:', error);
        process.exit(1);
    }
}

if (require.main === module) {
    seedDatabase();
}

module.exports = seedDatabase;
