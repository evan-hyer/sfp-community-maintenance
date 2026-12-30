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
const sfp_logger_1 = __importStar(require("@flxbl-io/sfp-logger"));
const path = __importStar(require("path"));
const fileutils_1 = __importDefault(require("../../utils/fileutils"));
const retrieveMetadata_1 = require("../../utils/retrieveMetadata");
const core_1 = require("@salesforce/core");
const profileRetriever_1 = __importDefault(require("../metadata/retriever/profileRetriever"));
const source_deploy_retrieve_1 = require("@salesforce/source-deploy-retrieve");
const common_1 = require("@salesforce/source-deploy-retrieve/lib/src/common");
const metadataRetriever_1 = __importDefault(require("../metadata/retriever/metadataRetriever"));
class ProfileActions {
    constructor(org) {
        this.org = org;
        //TODO: Figure out from registry?
        this.profileFileExtension = '.' + source_deploy_retrieve_1.registry.types.profile.suffix + common_1.META_XML_SUFFIX;
        if (this.org) {
            this.conn = this.org.getConnection();
            this.profileRetriever = new profileRetriever_1.default(org.getConnection());
        }
    }
    async getRemoteProfilesWithLocalStatus(profileNames, packageDirectories) {
        let profilesStatus = {};
        profilesStatus.added = [];
        profilesStatus.updated = [];
        profilesStatus.deleted = [];
        //Load all local profiles
        let localProfiles = await this.loadProfileFromPackageDirectories(packageDirectories);
        //generate default path for new profiles
        let profilePath = path.join(await sfpowerkit_1.Sfpowerkit.getDefaultFolder(), 'main', 'default', 'profiles');
        //create folder structure
        fileutils_1.default.mkDirByPathSync(profilePath);
        // Query the profiles from org
        const remoteProfiles = await (0, retrieveMetadata_1.retrieveMetadata)([{ type: 'Profile', folder: null }], this.conn);
        if (profileNames && profileNames.length > 0) {
            for (let i = 0; i < profileNames.length; i++) {
                let profileName = profileNames[i];
                let found = false;
                for (let j = 0; j < localProfiles.length; j++) {
                    if (profileName === localProfiles[j].name && remoteProfiles.includes(profileName)) {
                        profilesStatus.updated.push(localProfiles[j]);
                        found = true;
                    }
                }
                if (!found) {
                    for (let k = 0; k < remoteProfiles.length; k++) {
                        if (remoteProfiles[k] === profileName) {
                            let newProfilePath = path.join(profilePath, remoteProfiles[k] + this.profileFileExtension);
                            profilesStatus.added.push({ path: newProfilePath, name: profileName });
                            found = true;
                            break;
                        }
                    }
                }
                if (!found) {
                    profilesStatus.deleted.push({ name: profileName });
                    sfp_logger_1.default.log(`Profile ${profileName} not found in the org`, sfp_logger_1.LoggerLevel.WARN);
                }
            }
        }
        else {
            sfp_logger_1.default.log('Load new profiles from server into the project directory', sfp_logger_1.LoggerLevel.DEBUG);
            profilesStatus.deleted = localProfiles.filter((profile) => {
                return !remoteProfiles.includes(profile.name);
            });
            profilesStatus.updated = localProfiles.filter((profile) => {
                return remoteProfiles.includes(profile.name);
            });
            if (remoteProfiles && remoteProfiles.length > 0) {
                let newProfiles = remoteProfiles.filter((profileObj) => {
                    let found = false;
                    for (let i = 0; i < profilesStatus.updated.length; i++) {
                        let fileName = profilesStatus.updated[i].name;
                        //escape some caracters
                        let onlineName = profileObj.replace("'", '%27');
                        onlineName = onlineName.replace('/', '%2F');
                        if (onlineName === fileName) {
                            found = true;
                            break;
                        }
                    }
                    return !found;
                });
                if (newProfiles && newProfiles.length > 0) {
                    sfp_logger_1.default.log('New profiles founds', sfp_logger_1.LoggerLevel.DEBUG);
                    for (let i = 0; i < newProfiles.length; i++) {
                        sfp_logger_1.default.log(newProfiles[i], sfp_logger_1.LoggerLevel.DEBUG);
                        let newProfilePath = path.join(profilePath, newProfiles[i] + this.profileFileExtension);
                        profilesStatus.added.push({ path: newProfilePath, name: newProfiles[i] });
                    }
                }
                else {
                    sfp_logger_1.default.log('No new profile found, Updating existing profiles', sfp_logger_1.LoggerLevel.INFO);
                }
            }
        }
        return profilesStatus;
    }
    async loadProfileFromPackageDirectories(packageDirectories) {
        let resolver = new source_deploy_retrieve_1.MetadataResolver();
        let profiles = [];
        //If packageDirectories are not mentioned, fetch all package directories
        if (!packageDirectories || packageDirectories.length == 0) {
            const project = await core_1.SfProject.resolve();
            packageDirectories = new Array();
            for (const packageDirectory of project.getPackageDirectories()) {
                packageDirectories.push(packageDirectory.path);
            }
        }
        //For each package directory, collect profiles
        for (const packageDirectory of packageDirectories) {
            profiles = profiles.concat(resolver.getComponentsFromPath(packageDirectory, new source_deploy_retrieve_1.ComponentSet([{ fullName: '*', type: source_deploy_retrieve_1.registry.types.profile.name }])));
        }
        let profileSourceFile = profiles.map((elem) => {
            return { path: elem.xml, name: elem.name };
        });
        return profileSourceFile;
    }
    async reconcileTabs(profileObj) {
        let tabRetriever = new metadataRetriever_1.default(this.org.getConnection(), source_deploy_retrieve_1.registry.types.customtab.name);
        if (profileObj.tabVisibilities !== undefined) {
            if (!Array.isArray(profileObj.tabVisibilities)) {
                profileObj.tabVisibilities = [profileObj.tabVisibilities];
            }
            let validArray = [];
            for (let i = 0; i < profileObj.tabVisibilities.length; i++) {
                let cmpObj = profileObj.tabVisibilities[i];
                let exist = await tabRetriever.isComponentExistsInProjectDirectoryOrInOrg(cmpObj.tab);
                if (exist) {
                    validArray.push(cmpObj);
                }
            }
            sfpowerkit_1.Sfpowerkit.log(`Tab Visibilities reduced from ${profileObj.tabVisibilities.length}  to  ${validArray.length}`, sfp_logger_1.LoggerLevel.DEBUG);
            profileObj.tabVisibilities = validArray;
        }
    }
}
exports.default = ProfileActions;
