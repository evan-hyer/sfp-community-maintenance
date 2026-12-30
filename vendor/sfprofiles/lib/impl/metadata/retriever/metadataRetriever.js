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
const sfpowerkit_1 = require("../../../utils/sfpowerkit");
const _ = __importStar(require("lodash"));
const queryExecutor_1 = __importDefault(require("../../../utils/queryExecutor"));
const metadataOperation_1 = __importDefault(require("../../../utils/metadataOperation"));
const source_deploy_retrieve_1 = require("@salesforce/source-deploy-retrieve");
const sfp_logger_1 = __importStar(require("@flxbl-io/sfp-logger"));
class MetadataRetriever {
    constructor(conn, componentType) {
        this._conn = conn;
        this._componentType = componentType;
    }
    get componentType() {
        return this._componentType;
    }
    async getComponents(parent) {
        let key = parent ? this._componentType + '_' + parent : this._componentType;
        if (!this._conn) {
            return [];
        }
        if (!sfpowerkit_1.Sfpowerkit.getFromCache(key)) {
            let items;
            if (this._componentType === 'UserLicense') {
                items = await this.getUserLicense();
            }
            else if (this._componentType === source_deploy_retrieve_1.registry.types.customobject.name) {
                items = await this.getCustomObjects();
            }
            else if (this._componentType === 'ObjectPermissions') {
                items = await this.getObjectPermissions();
            }
            else if (this._componentType === source_deploy_retrieve_1.registry.types.customobject.children.types.customfield.name) {
                items = await this.getFieldsByObjectName(parent);
            }
            else if (this._componentType === 'UserPermissions') {
                items = await this.getUserPermissions();
            }
            else if (this._componentType === source_deploy_retrieve_1.registry.types.layout.name) {
                items = await this.getLayouts();
            }
            else if (this._componentType === source_deploy_retrieve_1.registry.types.customtab.name) {
                items = await this.getTabs();
            }
            else if (this._componentType === source_deploy_retrieve_1.registry.types.customobject.children.types.recordtype.name) {
                items = await this.getRecordTypes();
            }
            else {
                items = await new metadataOperation_1.default(this._conn).getComponentsFromOrgUsingListMetadata(this._componentType);
            }
            //Set Full..
            sfpowerkit_1.Sfpowerkit.addToCache(key, items);
            for (const item of items) {
                sfpowerkit_1.Sfpowerkit.addToCache(`${this.componentType}_${item.fullName}`, true);
            }
        }
        return sfpowerkit_1.Sfpowerkit.getFromCache(key);
    }
    async getUserLicense() {
        let query = `Select Id, Name, LicenseDefinitionKey From UserLicense`;
        let queryUtil = new queryExecutor_1.default(this._conn);
        let items = await queryUtil.executeQuery(query, false);
        if (items === undefined || items === null) {
            items = [];
        }
        return items.map((lic) => {
            lic.fullName = lic.Name;
            return lic;
        });
    }
    async getTabs() {
        let query = `SELECT Id,  Name, SobjectName, DurableId, IsCustom, Label FROM TabDefinition`;
        let queryUtil = new queryExecutor_1.default(this._conn);
        let items = await queryUtil.executeQuery(query, false);
        if (items === undefined || items === null) {
            items = [];
        }
        items.map((tab) => {
            tab.fullName = tab.Name;
            return tab;
        });
        let listMetadataItems = await new metadataOperation_1.default(this._conn).getComponentsFromOrgUsingListMetadata(this._componentType);
        if (listMetadataItems.length > 0) {
            items = items.concat(listMetadataItems);
        }
        return items;
    }
    async isComponentExistsInTheOrg(item, parent) {
        let items = await this.getComponents(parent);
        //Do a cache hit before deep interospection
        let foundItem = item ? sfpowerkit_1.Sfpowerkit.getFromCache(`${this.componentType}_${item}`) : null;
        if (_.isNil(foundItem) && !_.isNil(items) && Array.isArray(items)) {
            foundItem = items.find((p) => {
                return (p === null || p === void 0 ? void 0 : p.fullName) === item;
            });
            foundItem = !_.isNil(foundItem);
        }
        return foundItem;
    }
    async isComponentExistsInProjectDirectory(item) {
        let found = false;
        if (!_.isNil(sfpowerkit_1.Sfpowerkit.getFromCache(`SOURCE_${this.componentType}_${item}`))) {
            found = true;
        }
        return found;
    }
    async isComponentExistsInProjectDirectoryOrInOrg(item, parent) {
        let found = false;
        //First check in directory
        found = await this.isComponentExistsInProjectDirectory(item);
        if (found === false) {
            found = await this.isComponentExistsInTheOrg(item, parent);
            sfp_logger_1.default.log(`Found in Org? ${item} ${found}`, sfp_logger_1.LoggerLevel.TRACE);
        }
        return found;
    }
    async getCustomObjects() {
        let results = await this._conn.describeGlobal();
        let entities = results.sobjects.map((sObject) => {
            return {
                QualifiedApiName: sObject.name,
                fullName: sObject.name,
            };
        });
        return entities;
    }
    async getUserPermissions() {
        let describeResult = await this._conn.sobject('PermissionSet').describe();
        let supportedPermissions = [];
        describeResult.fields.forEach((field) => {
            let fieldName = field['name'];
            if (fieldName.startsWith('Permissions')) {
                supportedPermissions.push({
                    fullName: fieldName.replace('Permissions', '').trim(),
                });
            }
        });
        return supportedPermissions;
    }
    async getObjectPermissions() {
        let objectForPermission = [];
        let res = await this._conn.query('SELECT SobjectType, count(Id) From ObjectPermissions Group By sObjectType');
        if (res !== undefined) {
            objectForPermission = res.records.map((elem) => {
                return { fullName: elem['SobjectType'] };
            });
        }
        if (!objectForPermission.includes('PersonAccount')) {
            objectForPermission.push({ fullName: 'PersonAccount' });
        }
        return objectForPermission;
    }
    async getFieldsByObjectName(objectName) {
        let fields = [];
        try {
            sfp_logger_1.default.log(`Fetching Field of Object ${objectName}`, sfp_logger_1.LoggerLevel.TRACE);
            let query = `SELECT Id, QualifiedApiName, EntityDefinitionId, DeveloperName, NameSpacePrefix FROM FieldDefinition WHERE EntityDefinition.QualifiedApiName='${objectName}'`;
            let queryUtil = new queryExecutor_1.default(this._conn);
            fields = await queryUtil.executeQuery(query, true);
            fields = fields.map((field) => {
                return { fullName: `${objectName}.${field.QualifiedApiName}` };
            });
        }
        catch (error) {
            sfp_logger_1.default.log(`Object not found ${objectName}..skipping`, sfp_logger_1.LoggerLevel.TRACE);
        }
        return fields;
    }
    async getRecordTypes() {
        let recordTypes = [];
        try {
            sfp_logger_1.default.log(`Fetching RecordTypes`, sfp_logger_1.LoggerLevel.TRACE);
            let queryUtil = new queryExecutor_1.default(this._conn);
            let isPersonAccountFieldDefinitionQuery = `SELECT QualifiedApiName FROM FieldDefinition WHERE EntityDefinition.QualifiedApiName='Account' AND QualifiedApiName='IsPersonAccount'`;
            let isPersonAccountFieldDefinitionRecords = await queryUtil.executeQuery(isPersonAccountFieldDefinitionQuery, true);
            let recordTypeQuery;
            if (isPersonAccountFieldDefinitionRecords.length > 0)
                recordTypeQuery = `SELECT Name, DeveloperName, SobjectType, NameSpacePrefix, IsPersonType FROM RecordType`;
            else
                recordTypeQuery = `SELECT Name, DeveloperName, SobjectType, NameSpacePrefix FROM RecordType`;
            recordTypes = await queryUtil.executeQuery(recordTypeQuery, false);
            recordTypes = recordTypes.map((recordType) => {
                let namespace = '';
                if (recordType.NamespacePrefix !== undefined &&
                    recordType.NamespacePrefix !== '' &&
                    recordType.NamespacePrefix !== null &&
                    recordType.NamespacePrefix !== 'null') {
                    namespace = recordType.NamespacePrefix + '__';
                }
                let rtObj = {
                    fullName: `${recordType.SobjectType}.${namespace}${recordType.DeveloperName}`,
                };
                if (recordType.IsPersonType) {
                    rtObj = {
                        fullName: `PersonAccount.${namespace}${recordType.DeveloperName}`,
                    };
                }
                return rtObj;
            });
        }
        catch (error) {
            sfp_logger_1.default.log(`Error fetching record types...`, sfp_logger_1.LoggerLevel.DEBUG);
            sfp_logger_1.default.log(error.message, sfp_logger_1.LoggerLevel.DEBUG);
        }
        return recordTypes;
    }
    async getLayouts() {
        sfp_logger_1.default.log(`Fetching Layouts`, sfp_logger_1.LoggerLevel.TRACE);
        let apiversion = await sfpowerkit_1.Sfpowerkit.getApiVersion();
        let layouts = await this._conn.metadata.list({
            type: source_deploy_retrieve_1.registry.types.layout.name,
        }, apiversion);
        if (layouts != undefined && layouts.length > 0) {
            for (let i = 0; i < layouts.length; i++) {
                if (layouts[i].namespacePrefix !== undefined &&
                    layouts[i].namespacePrefix !== '' &&
                    layouts[i].namespacePrefix !== null &&
                    layouts[i].namespacePrefix !== 'null') {
                    //apend namespacePrefix in layout
                    layouts[i].fullName = layouts[i].fullName.replace('-', `-${layouts[i].namespacePrefix}__`);
                }
            }
        }
        else {
            layouts = [];
        }
        return layouts;
    }
}
exports.default = MetadataRetriever;
