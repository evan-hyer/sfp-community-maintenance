// Adapted from https://github.com/nickadam/kv by Nick Vissari.
'use strict';
const { DatabaseSync } = require('node:sqlite');

class SQLITEKeyValue {
    constructor(path) {
        this.path = path;
    }

    init() {
        this.sqlite = new DatabaseSync(this.path);
        this.sqlite.exec('PRAGMA busy_timeout = 5000');
        this.sqlite.exec('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT, timestamp DATETIME DEFAULT CURRENT_TIMESTAMP)');
    }

    get(key) {
        const row = this.sqlite.prepare('SELECT v FROM kv WHERE k = ?').get(key);
        return row ? JSON.parse(row.v) : null;
    }

    set(key, value) {
        this.sqlite.prepare(
            'INSERT INTO kv (k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v,timestamp=CURRENT_TIMESTAMP'
        ).run(key, JSON.stringify(value));
    }
}

Object.defineProperty(exports, '__esModule', { value: true });
exports.default = SQLITEKeyValue;
