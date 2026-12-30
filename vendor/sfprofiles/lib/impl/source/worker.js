"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const path_1 = require("path");
const worker_threads_1 = require("worker_threads");
if (worker_threads_1.workerData.path.endsWith('.ts'))
    require('ts-node').register();
try {
    require((0, path_1.resolve)(__dirname, worker_threads_1.workerData.path));
}
catch (err) {
    console.log(err);
}
