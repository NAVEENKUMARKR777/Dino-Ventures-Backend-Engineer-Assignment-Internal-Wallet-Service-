const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');

class DatabaseWrapper {
    constructor() {
        this.db = null;
        this.dbPath = path.join(__dirname, '../../wallet.db');
        this.SQL = null;
    }

    async connect() {
        try {
            this.SQL = await initSqlJs();
            
            // Load existing database or create new one
            if (fs.existsSync(this.dbPath)) {
                const filebuffer = fs.readFileSync(this.dbPath);
                this.db = new this.SQL.Database(filebuffer);
            } else {
                this.db = new this.SQL.Database();
            }
            
            console.log('Connected to SQLite database');
        } catch (err) {
            console.error('Error opening database:', err.message);
            throw err;
        }
    }

    async close() {
        if (this.db) {
            // Save database to file
            const data = this.db.export();
            fs.writeFileSync(this.dbPath, Buffer.from(data));
            this.db.close();
            console.log('Database connection closed');
        }
    }

    run(sql, params = []) {
        try {
            // Handle parameter binding
            let finalSql = sql;
            for (let i = 0; i < params.length; i++) {
                finalSql = finalSql.replace('?', typeof params[i] === 'string' ? `'${params[i]}'` : params[i]);
            }
            
            this.db.run(finalSql);
            
            // For INSERT statements, get last insert rowid
            if (sql.trim().toUpperCase().startsWith('INSERT')) {
                const lastInsert = this.db.exec('SELECT last_insert_rowid() as id');
                return { 
                    id: lastInsert[0].values[0][0], 
                    changes: 1 
                };
            }
            
            return { id: null, changes: 1 };
        } catch (err) {
            throw err;
        }
    }

    get(sql, params = []) {
        try {
            // Handle parameter binding
            let finalSql = sql;
            for (let i = 0; i < params.length; i++) {
                finalSql = finalSql.replace('?', typeof params[i] === 'string' ? `'${params[i]}'` : params[i]);
            }
            
            const result = this.db.exec(finalSql);
            
            if (result.length === 0) {
                return undefined;
            }
            
            const columns = result[0].columns;
            const values = result[0].values[0];
            
            const row = {};
            for (let i = 0; i < columns.length; i++) {
                row[columns[i]] = values[i];
            }
            
            return row;
        } catch (err) {
            // Return undefined for no results
            if (err.message && err.message.includes('No row')) {
                return undefined;
            }
            throw err;
        }
    }

    all(sql, params = []) {
        try {
            // Handle parameter binding
            let finalSql = sql;
            for (let i = 0; i < params.length; i++) {
                finalSql = finalSql.replace('?', typeof params[i] === 'string' ? `'${params[i]}'` : params[i]);
            }
            
            const result = this.db.exec(finalSql);
            
            if (result.length === 0) {
                return [];
            }
            
            const columns = result[0].columns;
            const values = result[0].values;
            
            const rows = [];
            for (let i = 0; i < values.length; i++) {
                const row = {};
                for (let j = 0; j < columns.length; j++) {
                    row[columns[j]] = values[i][j];
                }
                rows.push(row);
            }
            
            return rows;
        } catch (err) {
            // Return empty array for no results
            if (err.message && err.message.includes('No row')) {
                return [];
            }
            throw err;
        }
    }

    async beginTransaction() {
        this.run('BEGIN IMMEDIATE TRANSACTION');
    }

    async commit() {
        this.run('COMMIT');
    }

    async rollback() {
        this.run('ROLLBACK');
    }

    // Execute multiple statements
    exec(sql) {
        try {
            this.db.exec(sql);
        } catch (err) {
            throw err;
        }
    }

    // Save database to file
    save() {
        if (this.db) {
            const data = this.db.export();
            fs.writeFileSync(this.dbPath, Buffer.from(data));
        }
    }
}

module.exports = new DatabaseWrapper();
