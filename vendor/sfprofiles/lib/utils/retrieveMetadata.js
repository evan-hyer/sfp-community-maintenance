"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.retrieveMetadata = void 0;
async function retrieveMetadata(types, connection) {
    const apiversion = await connection.retrieveMaxApiVersion();
    let toReturn = new Promise((resolve, reject) => {
        connection.metadata.list(types, apiversion).then(metadata => {
            let metadata_fullnames = [];
            for (let i = 0; i < metadata.length; i++) {
                metadata_fullnames.push(metadata[i].fullName);
            }
            resolve(metadata_fullnames);
        }).catch(err => {
            return reject(err);
        });
    });
    return toReturn;
}
exports.retrieveMetadata = retrieveMetadata;
