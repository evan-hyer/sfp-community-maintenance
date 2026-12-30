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
Object.defineProperty(exports, "__esModule", { value: true });
exports.PLUGIN_CACHE_FOLDER = void 0;
const sfp_logger_1 = __importStar(require("@flxbl-io/sfp-logger"));
const fs = __importStar(require("fs-extra"));
const path = require('path');
const _ = require('lodash');
const os = require('os');
const SEP = /\/|\\/;
exports.PLUGIN_CACHE_FOLDER = 'sfpowerkit';
class FileUtils {
    /**
     * Delete file or directories recursively from the project
     * @param deletedComponents Files or directories to delete
     */
    static deleteComponents(deletedComponents) {
        deletedComponents.forEach((component) => {
            if (fs.existsSync(component)) {
                if (fs.lstatSync(component).isDirectory()) {
                    FileUtils.deleteFolderRecursive(component);
                }
                else {
                    fs.unlinkSync(component);
                }
            }
        });
    }
    /**
     * Load all files from the given folder with the given extension
     * @param folder the folder from which files wille be loaded
     * @param extension File extension to load.
     */
    static getAllFilesSync(folder, extension = '.xml') {
        let result = [];
        let pathExists = fs.existsSync(folder);
        let folderName = path.basename(folder);
        if (!pathExists) {
            sfp_logger_1.default.log('Folder not exists: ' + folderName, sfp_logger_1.LoggerLevel.ERROR);
            return result;
        }
        let content = fs.readdirSync(folder);
        content.forEach((file) => {
            let curFile = path.join(folder, file);
            let stats = fs.statSync(curFile);
            if (stats.isFile()) {
                if (extension.indexOf(path.extname(curFile)) != -1 || extension === '') {
                    result.push(curFile);
                }
            }
            else if (stats.isDirectory()) {
                let files = this.getAllFilesSync(curFile, extension);
                result = _.concat(result, files);
            }
        });
        return result;
    }
    static getGlobalCacheDir() {
        let homedir = os.homedir();
        let configDir = homedir + path.sep + exports.PLUGIN_CACHE_FOLDER;
        if (!fs.existsSync(configDir)) {
            sfp_logger_1.default.log('Config folder does not exists, Creating Folder', sfp_logger_1.LoggerLevel.INFO);
            fs.mkdirSync(configDir);
        }
        return configDir;
    }
    /**
     * Get the cache path for the given cache file name
     * @param fileName
     */
    static getGlobalCachePath(fileName) {
        let homedir = os.homedir();
        let configDir = homedir + path.sep + exports.PLUGIN_CACHE_FOLDER;
        if (!fs.existsSync(configDir)) {
            sfp_logger_1.default.log('Config folder does not exists, Creating Folder', sfp_logger_1.LoggerLevel.INFO);
            fs.mkdirSync(configDir);
        }
        return configDir + path.sep + fileName;
    }
    /**
     * Get the cache path for local working directory
     * @param fileName
     */
    static getLocalCachePath(fileName) {
        let configDir = path.join(process.cwd(), '.sfdx', 'sfpowerkit');
        if (!fs.existsSync(configDir)) {
            sfp_logger_1.default.log('Config folder does not exists, Creating Folder', sfp_logger_1.LoggerLevel.INFO);
            fs.ensureDirSync(configDir);
        }
        return configDir + path.sep + fileName;
    }
    /**
     * Create a folder path recursively
     * @param targetDir
     * @param param1
     */
    static mkDirByPathSync(targetDir, { isRelativeToScript = false } = {}) {
        const sep = path.sep;
        const initDir = path.isAbsolute(targetDir) ? sep : '';
        const baseDir = isRelativeToScript ? __dirname : '.';
        targetDir.split(sep).reduce((parentDir, childDir) => {
            const curDir = path.resolve(baseDir, parentDir, childDir);
            try {
                fs.mkdirSync(curDir);
            }
            catch (err) {
                if (err.code !== 'EEXIST' && err.code !== 'EPERM' && err.code !== 'EISDIR') {
                    throw err;
                }
            }
            return curDir;
        }, initDir);
    }
    /**
     * Get the file name withoud extension
     * @param filePath file path
     * @param extension extension
     */
    static getFileNameWithoutExtension(filePath, extension) {
        let fileParts = filePath.split(SEP);
        let fileName = fileParts[fileParts.length - 1];
        if (extension) {
            fileName = fileName.substr(0, fileName.lastIndexOf(extension));
        }
        else {
            fileName = fileName.substr(0, fileName.indexOf('.'));
        }
        return fileName;
    }
    /**
     * Copu folder recursively
     * @param src source folder to copy
     * @param dest destination folder
     */
    static copyRecursiveSync(src, dest) {
        let exists = fs.existsSync(src);
        if (exists) {
            let stats = fs.statSync(src);
            let isDirectory = stats.isDirectory();
            if (isDirectory) {
                exists = fs.existsSync(dest);
                if (!exists) {
                    fs.mkdirSync(dest);
                }
                fs.readdirSync(src).forEach(function (childItemName) {
                    FileUtils.copyRecursiveSync(path.join(src, childItemName), path.join(dest, childItemName));
                });
            }
            else {
                fs.copyFileSync(src, dest);
            }
        }
    }
    /**
     * Get path to a given folder base on the parent folder
     * @param src  Parent folder
     * @param foldername folder to build the path to
     */
    static getFolderPath(src, foldername) {
        let exists = fs.existsSync(src);
        let toReturn = '';
        if (exists) {
            let stats = fs.statSync(src);
            let isDirectory = stats.isDirectory();
            if (isDirectory) {
                let childs = fs.readdirSync(src);
                for (let i = 0; i < childs.length; i++) {
                    let childItemName = childs[i];
                    if (childItemName === foldername) {
                        toReturn = path.join(src, childItemName);
                    }
                    else {
                        let childStat = fs.statSync(path.join(src, childItemName));
                        if (childStat.isDirectory()) {
                            toReturn = FileUtils.getFolderPath(path.join(src, childItemName), foldername);
                        }
                    }
                    if (toReturn !== '') {
                        break;
                    }
                }
            }
        }
        return toReturn;
    }
    /**
     * Delete a folder and its content recursively
     * @param folder folder to delete
     */
    static deleteFolderRecursive(folder) {
        if (fs.existsSync(folder)) {
            fs.readdirSync(folder).forEach(function (file, index) {
                let curPath = path.join(folder, file);
                if (fs.lstatSync(curPath).isDirectory()) {
                    // recurse
                    //console.log("Delete recursively");
                    FileUtils.deleteFolderRecursive(curPath);
                }
                else {
                    // delete file
                    //console.log("Delete file "+ curPath);
                    fs.unlinkSync(curPath);
                }
            });
            //console.log("delete folder "+ folder);
            fs.rmdirSync(folder);
        }
    }
    static makefolderid(length) {
        let result = '';
        const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let charactersLength = characters.length;
        for (let i = 0; i < length; i++) {
            result += characters.charAt(Math.floor(Math.random() * charactersLength));
        }
        return result;
    }
}
exports.default = FileUtils;
