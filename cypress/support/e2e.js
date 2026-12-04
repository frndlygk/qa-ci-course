import "allure-cypress";

Cypress.Commands.add('login', () => {
    cy.request('POST', '/reset');
    cy.visit('');
    cy.env(['API_KEY']).then(({ API_KEY }) => {
      cy.get('[data-testid="api-key-input"]').type(API_KEY, { log: false });
    });
    cy.get('[data-testid="connect-btn"]').click();
});