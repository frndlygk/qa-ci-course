describe('Quick Extra UI Checks', () => {
  it('creates task and waits 3 seconds', () => {
    cy.visit('/');
    cy.env(['API_KEY']).then(({ API_KEY }) => {
      cy.get('[data-testid="api-key-input"]').clear().type(API_KEY, { log: false });
    });
    cy.get('[data-testid="connect-btn"]').click();

    cy.get('[data-testid="new-task-input"]').type('Быстрая проверка');
    cy.get('[data-testid="add-task-btn"]').click();
    cy.wait(3000);
    cy.get('[data-testid="task-list"]').should('contain', 'Быстрая проверка');
  });

  it.skip('deletes task via UI', () => {
    cy.visit('/');
    cy.get('[data-testid="delete-btn"]').first().click();
  });
});
