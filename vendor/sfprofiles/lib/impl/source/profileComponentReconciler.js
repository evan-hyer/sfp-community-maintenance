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
const source_deploy_retrieve_1 = require("@salesforce/source-deploy-retrieve");
const metadataFiles_1 = __importDefault(require("../metadata/metadataFiles"));
const sfp_logger_1 = __importStar(require("@flxbl-io/sfp-logger"));
const sfpowerkit_1 = require("../../utils/sfpowerkit");
const userPermissionBuilder_1 = __importDefault(require("../metadata/builder/userPermissionBuilder"));
const metadataRetriever_1 = __importDefault(require("../metadata/retriever/metadataRetriever"));
const profileRetriever_1 = __importDefault(require("../metadata/retriever/profileRetriever"));
class ProfileComponentReconciler {
    //rivate profileRetriever;
    constructor(conn, isSourceOnly) {
        this.conn = conn;
        this.isSourceOnly = isSourceOnly;
    }
    async reconcileProfileComponents(profileObj, profileName) {
        sfp_logger_1.default.log(`Reconciling App: ${profileName}`, sfp_logger_1.LoggerLevel.DEBUG);
        await this.reconcileApp(profileObj);
        sfp_logger_1.default.log(`Reconciling Classes: ${profileName}`, sfp_logger_1.LoggerLevel.DEBUG);
        await this.reconcileClasses(profileObj);
        sfp_logger_1.default.log(`Reconciling Fields: ${profileName}`, sfp_logger_1.LoggerLevel.DEBUG);
        await this.reconcileFields(profileObj);
        sfp_logger_1.default.log(`Reconciling Objects: ${profileName}`, sfp_logger_1.LoggerLevel.DEBUG);
        await this.reconcileObjects(profileObj);
        sfp_logger_1.default.log(`Reconciling Pages: ${profileName}`, sfp_logger_1.LoggerLevel.DEBUG);
        await this.reconcilePages(profileObj);
        sfp_logger_1.default.log(`Reconciling Layouts: ${profileName}`, sfp_logger_1.LoggerLevel.DEBUG);
        await this.reconcileLayouts(profileObj);
        sfp_logger_1.default.log(`Reconciling Record Types: ${profileName}`, sfp_logger_1.LoggerLevel.DEBUG);
        await this.reconcileRecordTypes(profileObj);
        sfp_logger_1.default.log(`Reconciling  Tabs: ${profileName}`, sfp_logger_1.LoggerLevel.DEBUG);
        await this.reconcileTabs(profileObj);
        sfp_logger_1.default.log(`Reconciling  ExternalDataSources: ${profileName}`, sfp_logger_1.LoggerLevel.DEBUG);
        await this.reconcileExternalDataSource(profileObj);
        sfp_logger_1.default.log(`Reconciling  CustomPermissions: ${profileName}`, sfp_logger_1.LoggerLevel.DEBUG);
        await this.reconcileCustomPermission(profileObj);
        sfp_logger_1.default.log(`Reconciling  CustomMetadata: ${profileName}`, sfp_logger_1.LoggerLevel.DEBUG);
        await this.reconcileCustomMetadata(profileObj);
        sfp_logger_1.default.log(`Reconciling  CustomSettings: ${profileName}`, sfp_logger_1.LoggerLevel.DEBUG);
        await this.reconcileCustomSettings(profileObj);
        sfp_logger_1.default.log(`Reconciling  Flow: ${profileName}`, sfp_logger_1.LoggerLevel.DEBUG);
        await this.reconcileFlow(profileObj);
        sfp_logger_1.default.log(`Reconciling  Login Flows: ${profileName}`, sfp_logger_1.LoggerLevel.DEBUG);
        await this.reconcileLoginFlow(profileObj);
        sfp_logger_1.default.log(`Reconciling  User Licenses: ${profileName}`, sfp_logger_1.LoggerLevel.DEBUG);
        await this.cleanupUserLicenses(profileObj);
        sfp_logger_1.default.log(`Reconciling  User Permissions: ${profileName}`, sfp_logger_1.LoggerLevel.DEBUG);
        await this.reconcileUserPermissions(profileObj);
        sfp_logger_1.default.log(`All Components for ${profileName} reconciled`, sfp_logger_1.LoggerLevel.DEBUG);
        return profileObj;
    }
    async removeUserPermissionNotAvailableInOrg(profileObj, supportedPermissions) {
        if (profileObj.userPermissions !== undefined && profileObj.userPermissions.length > 0) {
            //Remove permission that are not present in the target org
            profileObj.userPermissions = profileObj.userPermissions.filter((permission) => {
                let supported = supportedPermissions.includes(permission.name);
                return supported;
            });
        }
    }
    async removePermissionsBasedOnProjectConfig(profileObj) {
        let pluginConfig = await sfpowerkit_1.Sfpowerkit.getConfig();
        let ignorePermissions = pluginConfig.ignoredPermissions || [];
        if (profileObj.userPermissions !== undefined && profileObj.userPermissions.length > 0) {
            profileObj.userPermissions = profileObj.userPermissions.filter((permission) => {
                let supported = !ignorePermissions.includes(permission.name);
                return supported;
            });
        }
    }
    removeUnsupportedUserPermissions(profileObj) {
        let profileRetriever;
        //if sourceonly mode load profileRetriever
        if (metadataFiles_1.default.sourceOnly) {
            profileRetriever = new profileRetriever_1.default(null);
        }
        else {
            profileRetriever = new profileRetriever_1.default(this.conn);
        }
        let unsupportedLicencePermissions = profileRetriever.getUnsupportedLicencePermissions(profileObj.userLicense);
        if (profileObj.userPermissions != null && profileObj.userPermissions.length > 0) {
            profileObj.userPermissions = profileObj.userPermissions.filter((permission) => {
                let supported = !unsupportedLicencePermissions.includes(permission.name);
                return supported;
            });
        }
    }
    async cleanupUserLicenses(profileObj) {
        if (!this.isSourceOnly) {
            //Manage licences
            let userLicenseRetriever = new metadataRetriever_1.default(this.conn, 'UserLicense');
            const isSupportedLicence = await userLicenseRetriever.isComponentExistsInTheOrg(profileObj.userLicense);
            if (!isSupportedLicence) {
                delete profileObj.userLicense;
            }
        }
    }
    async reconcileApp(profileObj) {
        let customApplications = new metadataRetriever_1.default(this.conn, source_deploy_retrieve_1.registry.types.customapplication.name);
        if (profileObj.applicationVisibilities !== undefined) {
            let validArray = [];
            for (let i = 0; i < profileObj.applicationVisibilities.length; i++) {
                let cmpObj = profileObj.applicationVisibilities[i];
                let exist = await customApplications.isComponentExistsInProjectDirectoryOrInOrg(cmpObj.application);
                if (exist) {
                    validArray.push(cmpObj);
                }
            }
            sfp_logger_1.default.log(`Application Visiblitilties reduced from ${profileObj.applicationVisibilities.length}  to  ${validArray.length}`, sfp_logger_1.LoggerLevel.DEBUG);
            profileObj.applicationVisibilities = validArray;
        }
    }
    async reconcileClasses(profileObj) {
        let apexClasses = new metadataRetriever_1.default(this.conn, source_deploy_retrieve_1.registry.types.apexclass.name);
        if (profileObj.classAccesses !== undefined) {
            if (!Array.isArray(profileObj.classAccesses)) {
                profileObj.classAccesses = [profileObj.classAccesses];
            }
            let validArray = [];
            for (let i = 0; i < profileObj.classAccesses.length; i++) {
                let cmpObj = profileObj.classAccesses[i];
                let exists = await apexClasses.isComponentExistsInProjectDirectoryOrInOrg(cmpObj.apexClass);
                if (exists) {
                    validArray.push(cmpObj);
                }
            }
            sfp_logger_1.default.log(`Class Access reduced from ${profileObj.classAccesses.length}  to  ${validArray.length}`, sfp_logger_1.LoggerLevel.DEBUG);
            profileObj.classAccesses = validArray;
        }
    }
    async reconcileFields(profileObj) {
        if (profileObj.fieldPermissions) {
            if (!Array.isArray(profileObj.fieldPermissions)) {
                profileObj.fieldPermissions = [profileObj.fieldPermissions];
            }
            let validArray = [];
            for (let i = 0; i < profileObj.fieldPermissions.length; i++) {
                let fieldRetriever = new metadataRetriever_1.default(this.conn, source_deploy_retrieve_1.registry.types.customobject.children.types.customfield.name);
                let cmpObj = profileObj.fieldPermissions[i];
                let parent = cmpObj.field.split('.')[0];
                let exists = await fieldRetriever.isComponentExistsInProjectDirectoryOrInOrg(cmpObj.field, parent);
                if (exists) {
                    validArray.push(cmpObj);
                }
            }
            sfp_logger_1.default.log(`Fields Level Permissions reduced from ${profileObj.fieldPermissions.length}  to  ${validArray.length}`, sfp_logger_1.LoggerLevel.DEBUG);
            profileObj.fieldPermissions = validArray;
        }
    }
    async reconcileLayouts(profileObj) {
        let layoutRetreiver = new metadataRetriever_1.default(this.conn, source_deploy_retrieve_1.registry.types.layout.name);
        let recordTypeRetriever = new metadataRetriever_1.default(this.conn, source_deploy_retrieve_1.registry.types.customobject.children.types.recordtype.name);
        if (profileObj.layoutAssignments !== undefined) {
            let validArray = [];
            for (let count = 0; count < profileObj.layoutAssignments.length; count++) {
                let cmpObj = profileObj.layoutAssignments[count];
                let exist = (await layoutRetreiver.isComponentExistsInProjectDirectoryOrInOrg(cmpObj.layout)) &&
                    (!cmpObj.recordType ||
                        (await recordTypeRetriever.isComponentExistsInProjectDirectoryOrInOrg(cmpObj.recordType)));
                if (exist) {
                    validArray.push(cmpObj);
                }
            }
            sfp_logger_1.default.log(`Layout Assignnments reduced from ${profileObj.layoutAssignments.length}  to  ${validArray.length}`, sfp_logger_1.LoggerLevel.DEBUG);
            profileObj.layoutAssignments = validArray;
        }
    }
    async reconcileObjects(profileObj) {
        let objectPermissionRetriever = new metadataRetriever_1.default(this.conn, 'ObjectPermissions');
        let objectRetriever = new metadataRetriever_1.default(this.conn, source_deploy_retrieve_1.registry.types.customobject.name);
        if (profileObj.objectPermissions !== undefined) {
            if (!Array.isArray(profileObj.objectPermissions)) {
                profileObj.objectPermissions = [profileObj.objectPermissions];
            }
            let validArray = [];
            for (let i = 0; i < profileObj.objectPermissions.length; i++) {
                let cmpObj = profileObj.objectPermissions[i];
                //Check Object exist in Source Directory
                let exist = await objectRetriever.isComponentExistsInProjectDirectory(cmpObj.object);
                if (!exist)
                    exist = await objectPermissionRetriever.isComponentExistsInTheOrg(cmpObj.object);
                if (exist) {
                    validArray.push(cmpObj);
                }
            }
            sfp_logger_1.default.log(`Object Permissions reduced from ${profileObj.objectPermissions.length}  to  ${validArray.length}`, sfp_logger_1.LoggerLevel.DEBUG);
            profileObj.objectPermissions = validArray;
        }
    }
    async reconcileCustomMetadata(profileObj) {
        let objectRetriever = new metadataRetriever_1.default(this.conn, source_deploy_retrieve_1.registry.types.customobject.name);
        if (profileObj.customMetadataTypeAccesses !== undefined) {
            if (!Array.isArray(profileObj.customMetadataTypeAccesses)) {
                profileObj.customMetadataTypeAccesses = [profileObj.customMetadataTypeAccesses];
            }
            let validArray = [];
            for (let i = 0; i < profileObj.customMetadataTypeAccesses.length; i++) {
                let cmpCM = profileObj.customMetadataTypeAccesses[i];
                let exist = await objectRetriever.isComponentExistsInProjectDirectoryOrInOrg(cmpCM.name);
                if (exist) {
                    validArray.push(cmpCM);
                }
            }
            sfp_logger_1.default.log(`CustomMetadata Access reduced from ${profileObj.customMetadataTypeAccesses.length}  to  ${validArray.length}`, sfp_logger_1.LoggerLevel.DEBUG);
            profileObj.customMetadataTypeAccesses = validArray;
        }
    }
    async reconcileCustomSettings(profileObj) {
        let objectRetriever = new metadataRetriever_1.default(this.conn, source_deploy_retrieve_1.registry.types.customobject.name);
        if (profileObj.customSettingAccesses !== undefined) {
            if (!Array.isArray(profileObj.customSettingAccesses)) {
                profileObj.customSettingAccesses = [profileObj.customSettingAccesses];
            }
            let validArray = [];
            for (let i = 0; i < profileObj.customSettingAccesses.length; i++) {
                let cmpCS = profileObj.customSettingAccesses[i];
                let exist = await objectRetriever.isComponentExistsInProjectDirectoryOrInOrg(cmpCS.name);
                if (exist) {
                    validArray.push(cmpCS);
                }
            }
            sfp_logger_1.default.log(`CustomSettings Access reduced from ${profileObj.customSettingAccesses.length}  to  ${validArray.length}`, sfp_logger_1.LoggerLevel.DEBUG);
            profileObj.customSettingAccesses = validArray;
        }
    }
    async reconcileExternalDataSource(profileObj) {
        let externalDataSourceRetriever = new metadataRetriever_1.default(this.conn, source_deploy_retrieve_1.registry.types.externaldatasource.name);
        if (profileObj.externalDataSourceAccesses !== undefined) {
            if (!Array.isArray(profileObj.externalDataSourceAccesses)) {
                profileObj.externalDataSourceAccesses = [profileObj.externalDataSourceAccesses];
            }
            let validArray = [];
            for (let i = 0; i < profileObj.externalDataSourceAccesses.length; i++) {
                let dts = profileObj.externalDataSourceAccesses[i];
                let exist = await externalDataSourceRetriever.isComponentExistsInProjectDirectoryOrInOrg(dts.externalDataSource);
                if (exist) {
                    validArray.push(dts);
                }
            }
            sfp_logger_1.default.log(`ExternalDataSource Access reduced from ${profileObj.externalDataSourceAccesses.length}  to  ${validArray.length}`, sfp_logger_1.LoggerLevel.DEBUG);
            profileObj.externalDataSourceAccesses = validArray;
        }
    }
    async reconcileFlow(profileObj) {
        let flowRetreiver = new metadataRetriever_1.default(this.conn, source_deploy_retrieve_1.registry.types.flow.name);
        if (profileObj.flowAccesses !== undefined) {
            if (!Array.isArray(profileObj.flowAccesses)) {
                profileObj.flowAccesses = [profileObj.flowAccesses];
            }
            let validArray = [];
            for (let i = 0; i < profileObj.flowAccesses.length; i++) {
                let flow = profileObj.flowAccesses[i];
                let exist = await flowRetreiver.isComponentExistsInProjectDirectoryOrInOrg(flow.flow);
                if (exist) {
                    validArray.push(flow);
                }
            }
            sfp_logger_1.default.log(`Flow Access reduced from ${profileObj.flowAccesses.length}  to  ${validArray.length}`, sfp_logger_1.LoggerLevel.DEBUG);
            profileObj.flowAccesses = validArray;
        }
    }
    async reconcileLoginFlow(profileObj) {
        let apexPageRetriver = new metadataRetriever_1.default(this.conn, source_deploy_retrieve_1.registry.types.apexpage.name);
        let flowRetreiver = new metadataRetriever_1.default(this.conn, source_deploy_retrieve_1.registry.types.flow.name);
        if (profileObj.loginFlows !== undefined) {
            if (!Array.isArray(profileObj.loginFlows)) {
                profileObj.loginFlows = [profileObj.loginFlows];
            }
            let validArray = [];
            for (let i = 0; i < profileObj.loginFlows.length; i++) {
                let loginFlow = profileObj.loginFlows[i];
                if (loginFlow.flow !== undefined) {
                    let exist = await flowRetreiver.isComponentExistsInProjectDirectoryOrInOrg(loginFlow.flow);
                    if (exist) {
                        validArray.push(loginFlow);
                    }
                }
                else if (loginFlow.vfFlowPage !== undefined) {
                    let exist = await apexPageRetriver.isComponentExistsInProjectDirectoryOrInOrg(loginFlow.vfFlowPage);
                    if (exist) {
                        validArray.push(loginFlow);
                    }
                }
            }
            sfp_logger_1.default.log(`LoginFlows reduced from ${profileObj.loginFlows.length}  to  ${validArray.length}`, sfp_logger_1.LoggerLevel.DEBUG);
            profileObj.loginFlows = validArray;
        }
    }
    async reconcileCustomPermission(profileObj) {
        let customPermissionsRetriever = new metadataRetriever_1.default(this.conn, source_deploy_retrieve_1.registry.types.custompermission.name);
        if (profileObj.customPermissions !== undefined) {
            if (!Array.isArray(profileObj.customPermissions)) {
                profileObj.customPermissions = [profileObj.customPermissions];
            }
            let validArray = [];
            for (let i = 0; i < profileObj.customPermissions.length; i++) {
                let customPermission = profileObj.customPermissions[i];
                let exist = await customPermissionsRetriever.isComponentExistsInProjectDirectoryOrInOrg(customPermission.name);
                if (exist) {
                    validArray.push(customPermission);
                }
            }
            sfp_logger_1.default.log(`CustomPermission reduced from ${profileObj.customPermissions.length}  to  ${validArray.length}`, sfp_logger_1.LoggerLevel.DEBUG);
            profileObj.customPermissions = validArray;
        }
    }
    async reconcilePages(profileObj) {
        let apexPageRetriver = new metadataRetriever_1.default(this.conn, source_deploy_retrieve_1.registry.types.apexpage.name);
        if (profileObj.pageAccesses !== undefined) {
            if (!Array.isArray(profileObj.pageAccesses)) {
                profileObj.pageAccesses = [profileObj.pageAccesses];
            }
            let validArray = [];
            for (let i = 0; i < profileObj.pageAccesses.length; i++) {
                let cmpObj = profileObj.pageAccesses[i];
                let exist = await apexPageRetriver.isComponentExistsInProjectDirectoryOrInOrg(cmpObj.apexPage);
                if (exist) {
                    validArray.push(cmpObj);
                }
            }
            sfp_logger_1.default.log(`Page Access Permissions reduced from ${profileObj.pageAccesses.length}  to  ${validArray.length}`, sfp_logger_1.LoggerLevel.DEBUG);
            profileObj.pageAccesses = validArray;
        }
    }
    async reconcileRecordTypes(profileObj) {
        let recordTypeRetriever = new metadataRetriever_1.default(this.conn, source_deploy_retrieve_1.registry.types.customobject.children.types.recordtype.name);
        if (profileObj.recordTypeVisibilities !== undefined) {
            if (!Array.isArray(profileObj.recordTypeVisibilities)) {
                profileObj.recordTypeVisibilities = [profileObj.recordTypeVisibilities];
            }
            let validArray = [];
            for (let i = 0; i < profileObj.recordTypeVisibilities.length; i++) {
                let cmpObj = profileObj.recordTypeVisibilities[i];
                let exist = await recordTypeRetriever.isComponentExistsInProjectDirectoryOrInOrg(cmpObj.recordType);
                if (exist) {
                    validArray.push(cmpObj);
                }
            }
            sfp_logger_1.default.log(`Record Type Visibilities reduced from ${profileObj.recordTypeVisibilities.length}  to  ${validArray.length}`, sfp_logger_1.LoggerLevel.DEBUG);
            profileObj.recordTypeVisibilities = validArray;
        }
    }
    async reconcileTabs(profileObj) {
        let tabRetriever = new metadataRetriever_1.default(this.conn, source_deploy_retrieve_1.registry.types.customtab.name);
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
            sfp_logger_1.default.log(`Tab Visibilities reduced from ${profileObj.tabVisibilities.length}  to  ${validArray.length}`, sfp_logger_1.LoggerLevel.DEBUG);
            profileObj.tabVisibilities = validArray;
        }
    }
    async fetchPermissions() {
        let permissionRetriever = new metadataRetriever_1.default(this.conn, 'UserPermissions');
        let permissionSets = await permissionRetriever.getComponents();
        let supportedPermissions = permissionSets.map((elem) => {
            return elem.fullName;
        });
        return supportedPermissions;
    }
    async reconcileUserPermissions(profileObj) {
        if (profileObj.userPermissions == null || profileObj.userPermissions.length === 0) {
            return;
        }
        //Delete all user Permissions if the profile is standard one
        let isCustom = profileObj.custom;
        if (!isCustom) {
            delete profileObj.userPermissions;
            return;
        }
        //Remove unsupported userPermission
        this.removeUnsupportedUserPermissions(profileObj);
        sfp_logger_1.default.log('Removed Unsupported User Pemrmisions ', sfp_logger_1.LoggerLevel.TRACE);
        let userPermissionBuilder = new userPermissionBuilder_1.default();
        //IS sourceonly, use ignorePermission set in sfdxProject.json file
        if (metadataFiles_1.default.sourceOnly) {
            await this.removePermissionsBasedOnProjectConfig(profileObj);
            await userPermissionBuilder.handlePermissionDependency(profileObj, []);
        }
        else {
            let supportedPermissions = await this.fetchPermissions();
            await this.removeUserPermissionNotAvailableInOrg(profileObj, supportedPermissions);
            await userPermissionBuilder.handlePermissionDependency(profileObj, supportedPermissions);
        }
    }
}
exports.default = ProfileComponentReconciler;
