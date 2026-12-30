"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const sfp_logger_1 = __importStar(require("@flxbl-io/sfp-logger"));
const async_retry_1 = __importDefault(require("async-retry"));
class QueryExecutor {
    constructor(conn) {
        this.conn = conn;
    }
    async executeQuery(query, tooling) {
        return await (0, async_retry_1.default)(async () => {
            var _a, _b;
            try {
                // First try normal query
                return await this.executeNormalQuery(query, tooling);
            }
            catch (error) {
                // If we get a header size error, fallback to bulk query
                if (((_a = error.message) === null || _a === void 0 ? void 0 : _a.includes('431')) || ((_b = error.message) === null || _b === void 0 ? void 0 : _b.includes('Request Header Fields Too Large'))) {
                    return await this.executeBulkQuery(query);
                }
                throw error;
            }
        }, {
            retries: 5,
            minTimeout: 2000,
            onRetry: (error) => {
                sfp_logger_1.default.log(`Retrying Network call due to ${error.message}`, sfp_logger_1.LoggerLevel.INFO);
            },
        });
    }
    async executeNormalQuery(query, tooling) {
        let results;
        if (tooling) {
            results = (await this.conn.tooling.query(query));
        }
        else {
            results = (await this.conn.query(query));
        }
        if (!results.done) {
            let tempRecords = results.records;
            while (!results.done) {
                results = await this.queryMore(results.nextRecordsUrl, tooling);
                tempRecords = tempRecords.concat(results.records);
            }
            results.records = tempRecords;
        }
        return results.records;
    }
    async executeBulkQuery(query) {
        try {
            // Extract object type from query
            const objectType = this.getObjectTypeFromQuery(query);
            const queryStream = await this.conn.bulk2.query(query);
            // Collect records from stream
            const records = [];
            for await (const record of queryStream) {
                records.push(record);
            }
            // Transform results to match REST API format
            return records.map((record) => ({
                attributes: {
                    type: objectType,
                    url: `/services/data/v${this.conn.version}/sobjects/${objectType}/${record.Id}`
                },
                ...record
            }));
        }
        catch (error) {
            throw new Error(`Bulk query failed: ${error.message}`);
        }
    }
    getObjectTypeFromQuery(query) {
        const matches = query.match(/FROM\s+([a-zA-Z0-9_]+)/i);
        if (!matches || !matches[1]) {
            throw new Error('Unable to determine object type from query');
        }
        return matches[1];
    }
    async queryMore(url, tooling) {
        let result;
        if (tooling) {
            result = (await this.conn.tooling.queryMore(url));
        }
        else {
            result = (await this.conn.queryMore(url));
        }
        return result;
    }
}
exports.default = QueryExecutor;
