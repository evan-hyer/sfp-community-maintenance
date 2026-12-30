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
const sfpowerkit_1 = require("./sfpowerkit");
const sfp_logger_1 = __importStar(require("@flxbl-io/sfp-logger"));
const async_retry_1 = __importDefault(require("async-retry"));
class MetadataOperation {
    constructor(conn) {
        this.conn = conn;
    }
    async getComponentsFromOrgUsingListMetadata(componentType) {
        const apiversion = await sfpowerkit_1.Sfpowerkit.getApiVersion();
        return await (0, async_retry_1.default)(async () => {
            try {
                let items = await this.conn.metadata.list({
                    type: componentType,
                }, apiversion);
                if (items === undefined || items === null) {
                    items = [];
                }
                if (!Array.isArray(items)) {
                    items = [items];
                }
                return items;
            }
            catch (error) {
                throw new Error(`Unable to fetch list for ${componentType}`);
            }
        }, {
            retries: 5,
            minTimeout: 2000,
            onRetry: (error) => {
                sfp_logger_1.default.log(`Retrying Network call due to ${error.message}`, sfp_logger_1.LoggerLevel.INFO);
            },
        });
    }
    async describeAnObject(componentType) {
        return await (0, async_retry_1.default)(async () => {
            try {
                return await this.conn.sobject(componentType).describe();
            }
            catch (error) {
                throw new Error(`Unable to describe  ${componentType}`);
            }
        }, {
            retries: 5,
            minTimeout: 2000,
            onRetry: (error) => {
                sfp_logger_1.default.log(`Retrying Network call due to ${error.message}`, sfp_logger_1.LoggerLevel.INFO);
            },
        });
    }
}
exports.default = MetadataOperation;
