const {defineConfig} = require('cypress');
const { allureCypress } = require("allure-cypress/reporter");
const fs = require('fs');

module.exports = defineConfig({
    video: true,
    e2e: {
        baseUrl: process.env.BASE_URL|| 'http://localhost:3000',
        setupNodeEvents(on, config) {
            allureCypress(on, config);
            on('after:spec', (spec, results) => {
                if (results && results.video) {
                    const failures = results.tests.some((test) =>
                        test.attempts.some((attempt) => attempt.state === 'failed')
                    );
                    if (!failures) {
                        fs.unlinkSync(results.video);
                    }
                }
            });
        },
        reporter: 'junit',
        reporterOptions: {
            mochaFile: 'test-results/my-test-output.xml'
        }
    },
});