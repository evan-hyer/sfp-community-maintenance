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
const sfpowerkit_1 = require("../../utils/sfpowerkit");
const path = __importStar(require("path"));
const _ = __importStar(require("lodash"));
const profileActions_1 = __importDefault(require("./profileActions"));
const fileutils_1 = __importDefault(require("../../utils/fileutils"));
const fs = __importStar(require("fs-extra"));
const worker_threads_1 = require("worker_threads");
const sfp_logger_1 = __importStar(require("@flxbl-io/sfp-logger"));
const metadataFiles_1 = __importDefault(require("../metadata/metadataFiles"));
class ProfileReconcile extends profileActions_1.default {
    async reconcile(srcFolders, profileList, destFolder) {
        //Get supported permissions from the org
        try {
            this.createDestinationFolder(destFolder);
            sfp_logger_1.default.log(`ProfileList ${JSON.stringify(profileList)}`, sfp_logger_1.LoggerLevel.DEBUG);
            if (_.isNil(srcFolders) || srcFolders.length === 0) {
                srcFolders = await sfpowerkit_1.Sfpowerkit.getProjectDirectories();
            }
            sfp_logger_1.default.log(`Project Directories ${JSON.stringify(srcFolders)}`, sfp_logger_1.LoggerLevel.TRACE);
            let localProfiles = await this.loadProfileFromPackageDirectories(srcFolders);
            //Find Profiles to Reconcile
            let profilesToReconcile = this.findProfilesToReconcile(profileList, localProfiles);
            sfp_logger_1.default.log(`Profiles Found in Project Directory ${profilesToReconcile.length}`, sfp_logger_1.LoggerLevel.INFO);
            let reconciledProfiles = [];
            //Reconcile one first, then do the rest later to use cache for subsequent one
            if (profilesToReconcile.length > 1) {
                reconciledProfiles = await this.runWorkers([profilesToReconcile[0]], destFolder);
                profilesToReconcile.shift();
            }
            reconciledProfiles = reconciledProfiles.concat(await this.runWorkers(profilesToReconcile, destFolder));
            return reconciledProfiles;
        }
        catch (err) {
            console.error(err);
            throw err;
        }
    }
    runWorkers(profilesToReconcile, destFolder) {
        let workerCount = 0;
        let finishedWorkerCount = 0;
        let chunk = 10; // One worker to process 10 profiles
        let i;
        let profileCount = profilesToReconcile.length;
        let result = [];
        let workerPromise = new Promise((resolve, reject) => {
            var _a;
            try {
                for (i = 0; i < profileCount; i += chunk) {
                    workerCount++;
                    let temparray = profilesToReconcile.slice(i, i + chunk);
                    sfp_logger_1.default.log(`Initiated Profile reconcile thread :${workerCount}  with a chunk of ${temparray.length} profiles`, sfp_logger_1.LoggerLevel.INFO);
                    sfp_logger_1.default.log(`Profiles queued in thread :${workerCount} :`, sfp_logger_1.LoggerLevel.INFO);
                    let reconcileWorkerFile;
                    //Switch to typescript while run locally using sfdx link, for debugging, else switch to js
                    if (fs.existsSync(path.resolve(__dirname, `./reconcileWorker.js`))) {
                        reconcileWorkerFile = `./reconcileWorker.js`;
                    }
                    else {
                        reconcileWorkerFile = `./reconcileWorker.ts`;
                    }
                    sfp_logger_1.default.log(`reconcileWorkerFile: ${reconcileWorkerFile}`, sfp_logger_1.LoggerLevel.TRACE);
                    const workerData = {
                        profileChunk: temparray,
                        destFolder: destFolder,
                        targetOrg: (_a = this.org) === null || _a === void 0 ? void 0 : _a.getUsername(), //Org can be null during source only reconcile
                        loglevel: sfp_logger_1.default.logLevel,
                        isJsonFormatEnabled: sfpowerkit_1.Sfpowerkit.isJsonFormatEnabled,
                        isSourceOnly: metadataFiles_1.default.sourceOnly,
                        path: reconcileWorkerFile,
                    };
                    const worker = new worker_threads_1.Worker(path.resolve(__dirname, './worker.js'), {
                        workerData
                    });
                    worker.on('message', (data) => {
                        // eslint-disable-next-line @typescript-eslint/no-array-constructor
                        sfp_logger_1.default.log(`Message received: ${data}`, sfp_logger_1.LoggerLevel.TRACE);
                        let completedProfiles = new Array();
                        completedProfiles.push(...data);
                        for (const profile of completedProfiles) {
                            sfp_logger_1.default.log(`Reconciled Profile ${profile}`, sfp_logger_1.LoggerLevel.INFO);
                        }
                        result.push(...data);
                    });
                    worker.on('error', (err) => {
                        sfp_logger_1.default.log(`Error while running worker ${err}`, sfp_logger_1.LoggerLevel.ERROR);
                        reject(err);
                    });
                    worker.on('exit', (code) => {
                        finishedWorkerCount++;
                        sfp_logger_1.default.log(`Worker stopped with exit code ${code}`, sfp_logger_1.LoggerLevel.TRACE);
                        if (code !== 0)
                            //reject(new Error(`Worker stopped with exit code ${code}`));
                            sfp_logger_1.default.log(`Worker stopped with exit code ${code}`, sfp_logger_1.LoggerLevel.ERROR);
                        if (workerCount === finishedWorkerCount) {
                            resolve(result);
                        }
                    });
                }
            }
            catch (err) {
                console.error(err);
                throw err;
            }
        });
        return workerPromise;
    }
    findProfilesToReconcile(profileList, localProfiles) {
        let profilesToReconcile;
        if (profileList.length > 0) {
            profilesToReconcile = localProfiles.filter((elem) => {
                if (profileList.includes(elem.name))
                    return true;
            });
        }
        else {
            profilesToReconcile = localProfiles;
        }
        return profilesToReconcile;
    }
    createDestinationFolder(destFolder) {
        if (!_.isNil(destFolder)) {
            fileutils_1.default.mkDirByPathSync(destFolder);
        }
    }
}
exports.default = ProfileReconcile;
