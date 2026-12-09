const {defineConfig} = require('cypress');
const { allureCypress } = require("allure-cypress/reporter");

module.exports = defineConfig({
    video: true,
    e2e: {
        baseUrl: process.env.BASE_URL|| 'http://localhost:3000',
        setupNodeEvents(on, config) {
            allureCypress(on, config);
        },
        reporter: 'junit',
        reporterOptions: {
            mochaFile: 'test-results/my-test-output-[hash].xml'
        }
    },
    retries: {
        runMode: 2,
        openMode: 0
    },
    defaultCommandTimeout: 8000,
    requestTimeout: 10000,
});