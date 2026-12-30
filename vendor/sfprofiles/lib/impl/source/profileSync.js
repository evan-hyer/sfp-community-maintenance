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
const fs = __importStar(require("fs-extra"));
const _ = __importStar(require("lodash"));
const profileActions_1 = __importDefault(require("./profileActions"));
const profileWriter_1 = __importDefault(require("../metadata/writer/profileWriter"));
const path = __importStar(require("path"));
class ProfileSync extends profileActions_1.default {
    async sync(srcFolders, profilesToSync, isdelete) {
        sfp_logger_1.default.log('Retrieving profiles', sfp_logger_1.LoggerLevel.DEBUG);
        //Display provided profiles if any
        if (!_.isNil(profilesToSync) && profilesToSync.length !== 0) {
            sfp_logger_1.default.log('Requested  profiles are..', sfp_logger_1.LoggerLevel.DEBUG);
            profilesToSync.forEach((element) => {
                sfp_logger_1.default.log(element, sfp_logger_1.LoggerLevel.DEBUG);
            });
        }
        //Fetch all profiles if source folders if not provided
        const isToFetchNewProfiles = _.isNil(srcFolders) || srcFolders.length === 0;
        sfp_logger_1.default.log('Source Folders are', sfp_logger_1.LoggerLevel.DEBUG);
        srcFolders.forEach((element) => {
            sfp_logger_1.default.log(element, sfp_logger_1.LoggerLevel.DEBUG);
        });
        //get local profiles when profile path is provided
        const profilesInProjectDir = await this.loadProfileFromPackageDirectories(srcFolders);
        //If dont fetch add those to profilesToSync
        if (!isToFetchNewProfiles && profilesToSync.length < 1) {
            profilesInProjectDir.forEach((element) => {
                profilesToSync.push(element.name);
            });
        }
        //Grab status of the profiles (Add, Update or Delete)
        const profileStatus = await this.getRemoteProfilesWithLocalStatus(profilesToSync, srcFolders);
        let profilesToRetrieve = [];
        if (isToFetchNewProfiles) {
            //Retriving local profiles and anything extra found in the org
            profilesToRetrieve = _.union(profileStatus.added, profileStatus.updated);
        }
        else {
            //Retriving only local profiles
            profilesToRetrieve = profileStatus.updated;
            profileStatus.added = [];
        }
        profilesToRetrieve.sort((a, b) => a.name.localeCompare(b.name));
        sfp_logger_1.default.log(`Number of profiles to retrieve ${profilesToRetrieve.length}`, sfp_logger_1.LoggerLevel.INFO);
        if (profilesToRetrieve.length > 0) {
            let i, j;
            const chunk = 10;
            let profilesToRetrieveChunked = [];
            sfp_logger_1.default.log(`Beginning retrieval of ${profilesToRetrieve} profiles.`, sfp_logger_1.LoggerLevel.DEBUG);
            for (i = 0, j = profilesToRetrieve.length; i < j; i += chunk) {
                const chunkSize = (j - i > chunk ? chunk : j - i);
                sfp_logger_1.default.log(`Reconciling ${chunkSize}`, sfp_logger_1.LoggerLevel.DEBUG);
                //slice profilesToRetrieve in chunk
                profilesToRetrieveChunked = profilesToRetrieve.slice(i, i + chunk);
                const remoteProfiles = await this.profileRetriever.loadProfiles(_.uniq(profilesToRetrieveChunked.map((elem) => {
                    return elem.name;
                })));
                const profileWriter = new profileWriter_1.default();
                for (let count = 0; count < remoteProfiles.length; count++) {
                    const profileObj = remoteProfiles[count];
                    sfp_logger_1.default.log(`Reconciling profile ${profileObj.fullName} (${i + count} of ${profilesToRetrieve})`, sfp_logger_1.LoggerLevel.DEBUG);
                    sfp_logger_1.default.log('Reconciling Tabs', sfp_logger_1.LoggerLevel.DEBUG);
                    await this.reconcileTabs(profileObj);
                    //Find correct profile path, so that remote could be overlaid
                    const indices = _.keys(_.pickBy(profilesToRetrieveChunked, { name: profileObj.fullName }));
                    for (const index of indices) {
                        const filePath = profilesToRetrieveChunked[index].path;
                        if (filePath) {
                            profileWriter.writeProfile(profileObj, path.join(process.cwd(), profilesToRetrieveChunked[index].path));
                        }
                        else {
                            sfp_logger_1.default.log('File path not found...', sfp_logger_1.LoggerLevel.DEBUG);
                        }
                    }
                }
            }
            // progressBar.stop();
            sfp_logger_1.default.log('Profile retrieval completed.');
        }
        else {
            sfp_logger_1.default.log(`No Profiles found to retrieve`, sfp_logger_1.LoggerLevel.INFO);
        }
        if (profileStatus.deleted && isdelete) {
            profileStatus.deleted.forEach((profile) => {
                if (fs.existsSync(path.join(process.cwd(), profile.path))) {
                    fs.unlinkSync(path.join(process.cwd(), profile.path));
                }
            });
        }
        //Return final status
        return profileStatus;
    }
}
exports.default = ProfileSync;
