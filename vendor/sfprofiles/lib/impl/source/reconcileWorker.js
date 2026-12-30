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
const core_1 = require("@salesforce/core");
const sfpowerkit_1 = require("../../utils/sfpowerkit");
const sfp_logger_1 = __importStar(require("@flxbl-io/sfp-logger"));
const worker_threads_1 = require("worker_threads");
const fs = __importStar(require("fs-extra"));
const path = __importStar(require("path"));
const xml2js = __importStar(require("xml2js"));
const util = __importStar(require("util"));
const profileWriter_1 = __importDefault(require("../metadata/writer/profileWriter"));
const profileComponentReconciler_1 = __importDefault(require("./profileComponentReconciler"));
const source_deploy_retrieve_1 = require("@salesforce/source-deploy-retrieve");
class ReconcileWorker {
    constructor(targetOrg, isSourceOnly) {
        this.targetOrg = targetOrg;
        this.isSourceOnly = isSourceOnly;
    }
    async reconcile(profilesToReconcile, destFolder) {
        //Init Cache for each worker thread from file system
        sfpowerkit_1.Sfpowerkit.initCache();
        if (this.targetOrg) {
            const org = await core_1.Org.create({ aliasOrUsername: this.targetOrg });
            this.conn = org.getConnection();
        }
        else {
            //Load all local components from source to database
            await this.loadAllLocalComponents();
        }
        let result = [];
        for (let count = 0; count < profilesToReconcile.length; count++) {
            let reconciledProfile = await this.reconcileProfileJob(profilesToReconcile[count], destFolder);
            result.push(reconciledProfile[0]);
        }
        return result;
    }
    async loadAllLocalComponents() {
        const resolver = new source_deploy_retrieve_1.MetadataResolver();
        const project = await core_1.SfProject.resolve();
        let packageDirectories = project.getPackageDirectories();
        for (const packageDirectory of packageDirectories) {
            const components = resolver.getComponentsFromPath(packageDirectory.path);
            for (const component of components) {
                this.loadComponentsTocache(component);
            }
        }
    }
    loadComponentsTocache(component) {
        sfpowerkit_1.Sfpowerkit.addToCache(`SOURCE_${component.type.name}_${component.fullName}`, true);
        sfpowerkit_1.Sfpowerkit.addToCache(`${component.type.name}_SOURCE_CACHE_AVAILABLE`, true);
        let children = component.getChildren();
        for (const child of children) {
            this.loadComponentsTocache(child);
        }
    }
    reconcileProfileJob(profileComponent, destFolder) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        let reconcilePromise = new Promise((resolve, reject) => {
            let result = []; // Handle result of command execution
            let profileXmlString = fs.readFileSync(profileComponent.path);
            const parser = new xml2js.Parser({ explicitArray: true });
            const parseString = util.promisify(parser.parseString);
            parseString(profileXmlString)
                .then((parseResult) => {
                let profileWriter = new profileWriter_1.default();
                const profileObj = profileWriter.toProfile(parseResult.Profile); // as Profile
                return profileObj;
            })
                .then((profileObj) => {
                return new profileComponentReconciler_1.default(this.conn, this.isSourceOnly).reconcileProfileComponents(profileObj, profileComponent.name);
            })
                .then((profileObj) => {
                //write profile back
                let outputFile = profileComponent.path;
                if (destFolder != null) {
                    outputFile = path.join(destFolder, path.basename(profileComponent.path));
                }
                let profileWriter = new profileWriter_1.default();
                profileWriter.writeProfile(profileObj, outputFile);
                result.push(outputFile);
                resolve(result);
                return result;
            })
                .catch((error) => {
                sfp_logger_1.default.log(`Error while processing file ${profileComponent.path}.\n${error}`, sfp_logger_1.LoggerLevel.ERROR);
            });
        });
        return reconcilePromise;
    }
}
exports.default = ReconcileWorker;
sfpowerkit_1.Sfpowerkit.setLogLevel(worker_threads_1.workerData.loglevel, worker_threads_1.workerData.isJsonFormatEnabled);
let reconcileWorker = new ReconcileWorker(worker_threads_1.workerData.targetOrg, worker_threads_1.workerData.isSourceOnly);
reconcileWorker.reconcile(worker_threads_1.workerData.profileChunk, worker_threads_1.workerData.destFolder).then((result) => {
    worker_threads_1.parentPort.postMessage(result);
});
