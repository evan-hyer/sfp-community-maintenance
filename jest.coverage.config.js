const config = require('./jest.config');

module.exports = {
    ...config,
    collectCoverage: true,
    collectCoverageFrom: ['src/**/*.ts', 'vendor/**/*.js'],
    coverageDirectory: 'coverage/per-file',
    coverageReporters: ['json-summary', 'text-summary', 'html'],
    coverageThreshold: {
        'src/**/*.ts': { lines: 75 },
        'vendor/**/*.js': { lines: 75 },
    },
};
