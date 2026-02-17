const fs = require('fs');
const path = require('path');
const database = require('./database');

async function setupDatabase() {
    try {
        console.log('Setting up database...');
        
        await database.connect();
        
        // Read and execute schema
        const schemaPath = path.join(__dirname, 'schema.sql');
        const schema = fs.readFileSync(schemaPath, 'utf8');
        await database.exec(schema);
        
        console.log('Database schema created successfully');
        
        await database.close();
        
    } catch (error) {
        console.error('Error setting up database:', error);
        process.exit(1);
    }
}

if (require.main === module) {
    setupDatabase();
}

module.exports = setupDatabase;
