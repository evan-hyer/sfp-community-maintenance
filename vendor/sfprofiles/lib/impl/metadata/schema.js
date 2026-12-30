"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PermissionSetTabVisibility = exports.TabVisibility = exports.ActionOverrideType = exports.FormFactor = void 0;
var FormFactor;
(function (FormFactor) {
    FormFactor["Large"] = "Large";
    FormFactor["Small"] = "Small";
    FormFactor["Medium"] = "Medium";
})(FormFactor || (exports.FormFactor = FormFactor = {}));
var ActionOverrideType;
(function (ActionOverrideType) {
    ActionOverrideType["default"] = "default";
    ActionOverrideType["flexipage"] = "flexipage";
    ActionOverrideType["lightningcomponent"] = "lightningcomponent";
    ActionOverrideType["scontrol"] = "scontrol";
    ActionOverrideType["standard"] = "standard";
    ActionOverrideType["visualforce"] = "visualforce";
})(ActionOverrideType || (exports.ActionOverrideType = ActionOverrideType = {}));
var TabVisibility;
(function (TabVisibility) {
    TabVisibility["DefaultOff"] = "DefaultOff";
    TabVisibility["DefaultOn"] = "DefaultOn";
    TabVisibility["Hidden"] = "Hidden";
})(TabVisibility || (exports.TabVisibility = TabVisibility = {}));
var PermissionSetTabVisibility;
(function (PermissionSetTabVisibility) {
    PermissionSetTabVisibility["Available"] = "Available";
    PermissionSetTabVisibility["None"] = "None";
    PermissionSetTabVisibility["Visible"] = "Visible";
})(PermissionSetTabVisibility || (exports.PermissionSetTabVisibility = PermissionSetTabVisibility = {}));
