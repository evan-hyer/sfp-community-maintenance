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
const _ = __importStar(require("lodash"));
const metadataRetriever_1 = __importDefault(require("./metadataRetriever"));
const queryExecutor_1 = __importDefault(require("../../../utils/queryExecutor"));
const metadataOperation_1 = __importDefault(require("../../../utils/metadataOperation"));
const unsuportedObjects = ['PersonAccount'];
/**
 *
 * Used to track Unsupported Userpermission per Licence
 * Update this list when Salesforce change supported permission per licence
 */
const userLicenceMap = [
    {
        name: 'Guest User License',
        unsupportedPermissions: ['PasswordNeverExpires'],
    },
];
class ProfileRetriever {
    constructor(conn) {
        this.conn = conn;
    }
    async loadProfiles(profileNames) {
        let profilePermissions = await this.fetchPermissionsWithValue(profileNames);
        let profiles = (await this.conn.metadata.read('Profile', profileNames));
        if (Array.isArray(profiles)) {
            for (let i = 0; i < profiles.length; i++) {
                await this.handlePermissions(profiles[i], profilePermissions);
                profiles[i] = await this.completeObjects(profiles[i], false);
            }
            return profiles;
        }
        else if (profiles !== null) {
            await this.handlePermissions(profiles, profilePermissions);
            profiles = await this.completeObjects(profiles, false);
            return [profiles];
        }
        else {
            return [];
        }
    }
    async handlePermissions(profileObj, permissions) {
        await this.handleViewAllDataPermission(profileObj);
        await this.handleInstallPackagingPermission(profileObj);
        this.handleQueryAllFilesPermission(profileObj);
        //Check if the permission QueryAllFiles is true and give read access to objects
        profileObj = await this.completeUserPermissions(profileObj, permissions);
        return profileObj;
    }
    async completeUserPermissions(profileObj, profilePermissions) {
        let supportedPermissions = await this.fetchPermissions();
        // remove unsupported userLicence
        let unsupportedLicencePermissions = this.getUnsupportedLicencePermissions(profileObj.userLicense);
        if (profileObj.userPermissions != null && profileObj.userPermissions.length > 0) {
            profileObj.userPermissions = profileObj.userPermissions.filter((permission) => {
                let supported = !unsupportedLicencePermissions.includes(permission.name);
                return supported;
            });
        }
        let notRetrievedPermissions = supportedPermissions.filter((permission) => {
            let found = null;
            if (profileObj.userPermissions != null && profileObj.userPermissions.length > 0) {
                found = profileObj.userPermissions.find((element) => {
                    return element.name === permission;
                });
            }
            return found === null || found === undefined;
        });
        let isCustom = '' + profileObj.custom;
        if (isCustom == 'false') {
            //Remove System permission for standard profile as Salesforce does not support edition on those profile
            delete profileObj.userPermissions;
        }
        else {
            for (let i = 0; i < notRetrievedPermissions.length; i++) {
                let profileName = decodeURIComponent(profileObj.fullName);
                let profilePermission = profilePermissions.find((record) => {
                    return record.Name == profileName;
                });
                let permissionField = 'Permissions' + notRetrievedPermissions[i];
                let permissionValue = false;
                if (profilePermission) {
                    permissionValue = profilePermission[permissionField];
                    if (permissionValue == undefined) {
                        permissionValue = false;
                    }
                }
                let newPermission = {
                    enabled: permissionValue,
                    name: notRetrievedPermissions[i],
                };
                if (profileObj.userPermissions === undefined) {
                    profileObj.userPermissions = new Array();
                }
                if (!Array.isArray(profileObj.userPermissions)) {
                    profileObj.userPermissions = [profileObj.userPermissions];
                }
                profileObj.userPermissions.push(newPermission);
            }
        }
        if (profileObj.userPermissions !== undefined) {
            profileObj.userPermissions.sort((perm1, perm2) => {
                let order = 0;
                if (perm1.name < perm2.name) {
                    order = -1;
                }
                else if (perm1.name > perm2.name) {
                    order = 1;
                }
                return order;
            });
        }
        return profileObj;
    }
    hasPermission(profileObj, permissionName) {
        let found = false;
        if (profileObj.userPermissions !== null &&
            profileObj.userPermissions !== undefined &&
            profileObj.userPermissions.length > 0) {
            for (let i = 0; i < profileObj.userPermissions.length; i++) {
                let element = profileObj.userPermissions[i];
                if (element.name === permissionName) {
                    found = element.enabled;
                    break;
                }
            }
        }
        return found;
    }
    async completeObjects(profileObj, access = true) {
        let objPerm = ProfileRetriever.filterObjects(profileObj);
        if (objPerm === undefined) {
            objPerm = new Array();
        }
        else if (!Array.isArray(objPerm)) {
            objPerm = [objPerm];
        }
        let objectPermissionsRetriever = new metadataRetriever_1.default(this.conn, 'ObjectPermissions');
        let objectPermissions = await objectPermissionsRetriever.getComponents();
        objectPermissions.forEach((obj) => {
            let name = obj.fullName;
            if (unsuportedObjects.includes(name)) {
                return;
            }
            let objectIsPresent = false;
            for (let i = 0; i < objPerm.length; i++) {
                if (objPerm[i].object === name) {
                    objectIsPresent = true;
                    break;
                }
                else {
                    objectIsPresent = false;
                }
            }
            if (objectIsPresent === false) {
                let objToInsert = ProfileRetriever.buildObjPermArray(name, access);
                if (profileObj.objectPermissions === undefined) {
                    profileObj.objectPermissions = new Array();
                }
                else if (!Array.isArray(profileObj.objectPermissions)) {
                    profileObj.objectPermissions = [profileObj.objectPermissions];
                }
                profileObj.objectPermissions.push(objToInsert);
            }
        });
        if (profileObj.objectPermissions !== undefined) {
            profileObj.objectPermissions.sort((obj1, obj2) => {
                let order = 0;
                if (obj1.object < obj2.object) {
                    order = -1;
                }
                else if (obj1.object > obj2.object) {
                    order = 1;
                }
                return order;
            });
        }
        return profileObj;
    }
    static buildObjPermArray(objectName, access = true) {
        let newObjPerm = {
            allowCreate: access,
            allowDelete: access,
            allowEdit: access,
            allowRead: access,
            modifyAllRecords: access,
            object: objectName,
            viewAllRecords: access,
        };
        return newObjPerm;
    }
    static filterObjects(profileObj) {
        return profileObj.objectPermissions;
    }
    async enablePermission(profileObj, permissionName) {
        let found = false;
        if (profileObj.userPermissions !== null && profileObj.userPermissions.length > 0) {
            for (let i = 0; i < profileObj.userPermissions.length; i++) {
                let element = profileObj.userPermissions[i];
                if (element.name === permissionName) {
                    element.enabled = true;
                    found = true;
                    break;
                }
            }
        }
        if (!found) {
            if (profileObj.userPermissions === null || profileObj.userPermissions === undefined) {
                profileObj.userPermissions = [];
            }
            let supportedPermissions = await this.fetchPermissions();
            if (supportedPermissions.includes(permissionName)) {
                let permission = {
                    name: permissionName,
                    enabled: true,
                };
                profileObj.userPermissions.push(permission);
            }
        }
    }
    handleQueryAllFilesPermission(profileObj) {
        let isQueryAllFilesPermission = this.hasPermission(profileObj, 'QueryAllFiles');
        if (isQueryAllFilesPermission &&
            profileObj.objectPermissions !== undefined &&
            profileObj.objectPermissions.length > 0) {
            for (let i = 0; i < profileObj.objectPermissions.length; i++) {
                profileObj.objectPermissions[i].allowRead = true;
                profileObj.objectPermissions[i].viewAllRecords = true;
            }
        }
    }
    async handleViewAllDataPermission(profileObj) {
        let isViewAllData = this.hasPermission(profileObj, 'ViewAllData');
        if (isViewAllData && profileObj.objectPermissions !== undefined && profileObj.objectPermissions.length > 0) {
            for (let i = 0; i < profileObj.objectPermissions.length; i++) {
                profileObj.objectPermissions[i].allowRead = true;
                profileObj.objectPermissions[i].viewAllRecords = true;
            }
        }
        if (isViewAllData) {
            await this.enablePermission(profileObj, 'ViewPlatformEvents');
            await this.enablePermission(profileObj, 'ViewDataLeakageEvents');
        }
    }
    async handleInstallPackagingPermission(profileObj) {
        let hasPermission = this.hasPermission(profileObj, 'InstallPackaging');
        if (hasPermission) {
            await this.enablePermission(profileObj, 'ViewDataLeakageEvents');
        }
    }
    getUnsupportedLicencePermissions(licence) {
        if (!_.isNil(licence)) {
            for (let i = 0; i < userLicenceMap.length; i++) {
                if (userLicenceMap[i].name.trim().toLocaleLowerCase() === licence.trim().toLocaleLowerCase()) {
                    return userLicenceMap[i].unsupportedPermissions;
                }
            }
        }
        return [];
    }
    async fetchPermissions() {
        let permissionRetriever = new metadataRetriever_1.default(this.conn, 'UserPermissions');
        let permissionSets = await permissionRetriever.getComponents();
        let supportedPermissions = permissionSets.map((elem) => {
            return elem.fullName;
        });
        return supportedPermissions;
    }
    async fetchPermissionsWithValue(profileNames) {
        let describeResult = await new metadataOperation_1.default(this.conn).describeAnObject('Profile');
        let permissions = [];
        describeResult.fields.forEach((field) => {
            let fieldName = field['name'];
            if (fieldName.startsWith('Permissions')) {
                permissions.push(fieldName.trim());
            }
        });
        // REST SOQL is sent in the URL. Large orgs can expose hundreds of permissions.
        const names = profileNames.map(name => decodeURIComponent(name)
            .replaceAll("\\", "\\\\").replaceAll("'", "\\'"));
        const executor = new queryExecutor_1.default(this.conn);
        const byId = new Map();
        for (let offset = 0; offset < permissions.length; offset += 80) {
            const fields = permissions.slice(offset, offset + 80).join(', ');
            const query = "SELECT Id, Name, " + fields + " FROM Profile WHERE Name IN ('" + names.join("','") + "')";
            for (const row of await executor.executeQuery(query, false)) {
                byId.set(row.Id, Object.assign(byId.get(row.Id) || {}, row));
            }
        }
        return Array.from(byId.values());
    }
}
ProfileRetriever.supportedMetadataTypes = [
    'ApexClass',
    'CustomApplication',
    'CustomObject',
    'CustomField',
    'Layout',
    'ApexPage',
    'CustomTab',
    'RecordType',
    'SystemPermissions',
];
exports.default = ProfileRetriever;
