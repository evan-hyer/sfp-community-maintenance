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
exports.Sfpowerkit = void 0;
const core_1 = require("@salesforce/core");
const chalk_1 = __importDefault(require("chalk"));
const fs = __importStar(require("fs-extra"));
const sqlitekv_1 = __importDefault(require("./sqlitekv"));
const fileutils_1 = __importDefault(require("./fileutils"));
const sfp_logger_1 = __importDefault(require("@flxbl-io/sfp-logger"));
const node_cache_1 = __importDefault(require("node-cache"));
class Sfpowerkit {
    static enableColor() {
        chalk_1.default.level = 2;
    }
    static disableColor() {
        chalk_1.default.level = 0;
    }
    static resetCache() {
        const cachePath = fileutils_1.default.getLocalCachePath('sfpowerkit-cache.db');
        if (fs.existsSync(cachePath))
            fs.unlinkSync(cachePath);
    }
    static initCache() {
        try {
            //Set the cache path on init,
            //TODO: Move this to a temporary directory with randomization
            Sfpowerkit.cache = new sqlitekv_1.default(fileutils_1.default.getLocalCachePath('sfpowerkit-cache.db'));
            Sfpowerkit.cache.init();
        }
        catch (error) {
            //Fallback to NodeCache, as sqlite cache cant be lazily loaded
            //Retreive and Merge doesnt have workers so sqlite cant be loaded.. need further investigation
            Sfpowerkit.cache = new node_cache_1.default();
        }
    }
    static getFromCache(key) {
        return Sfpowerkit.cache.get(key);
    }
    static addToCache(key, value) {
        return Sfpowerkit.cache.set(key, value);
    }
    static setLogLevel(logLevel, isJsonFormatEnabled) {
        this.isJsonFormatEnabled = isJsonFormatEnabled ? true : false;
    }
    static setProjectDirectories(packagedirectories) {
        Sfpowerkit.projectDirectories = packagedirectories;
    }
    static async getProjectDirectories() {
        if (!Sfpowerkit.projectDirectories) {
            Sfpowerkit.projectDirectories = [];
            const dxProject = await core_1.SfProject.resolve();
            const project = await dxProject.retrieveSfProjectJson();
            const packages = (project.getPackageDirectoriesSync()) || [];
            packages.forEach((element) => {
                Sfpowerkit.projectDirectories.push(element.path);
                if (element.default) {
                    Sfpowerkit.defaultFolder = element.path;
                }
            });
        }
        return Sfpowerkit.projectDirectories;
    }
    static async getDefaultFolder() {
        if (!Sfpowerkit.defaultFolder) {
            await Sfpowerkit.getProjectDirectories();
        }
        return Sfpowerkit.defaultFolder;
    }
    static setDefaultFolder(defaultFolder) {
        Sfpowerkit.defaultFolder = defaultFolder;
    }
    static async getConfig() {
        if (!Sfpowerkit.pluginConfig) {
            const dxProject = await core_1.SfProject.resolve();
            const project = await dxProject.retrieveSfProjectJson();
            const plugins = project.get('plugins') || {};
            const sfpowerkitConfig = plugins['sfpowerkit'];
            Sfpowerkit.pluginConfig = sfpowerkitConfig || {};
        }
        return Sfpowerkit.pluginConfig;
    }
    static setapiversion(apiversion) {
        Sfpowerkit.sourceApiVersion = apiversion;
    }
    static async getApiVersion() {
        if (!Sfpowerkit.sourceApiVersion) {
            const dxProject = await core_1.SfProject.resolve();
            const project = await dxProject.retrieveSfProjectJson();
            Sfpowerkit.sourceApiVersion = project.get('sourceApiVersion');
        }
        return Sfpowerkit.sourceApiVersion;
    }
    /**
     * Print log only if the log level for this commamnd matches the log level for the message
     * @param message Message to print
     * @param messageLoglevel Log level for the message
     */
    static log(message, logLevel) {
        // TODO: Ensure usage of this logging mechanism is deprecated
        if (this.isJsonFormatEnabled)
            return;
        sfp_logger_1.default.log(message, logLevel);
    }
}
exports.Sfpowerkit = Sfpowerkit;
