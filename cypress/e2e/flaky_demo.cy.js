describe('Task Tracker Stability Suite (Draft)', () => {
  function connect() {
    cy.visit('/');
    cy.env(['API_KEY']).then(({ API_KEY }) => {
      cy.get('[data-testid="api-key-input"]').clear().type(API_KEY, { log: false });
    });
    cy.get('[data-testid="connect-btn"]').click();
    cy.get('[data-testid="app-section"]').should('be.visible');
  }

  it('creates urgent task and immediately checks count', () => {
    cy.request('POST', '/reset').its('status').should('eq', 204);
    connect();

    cy.get('[data-testid="new-task-input"]').type('Срочная задача');
    cy.get('[data-testid="add-task-btn"]').click();
    cy.wait(100);
    cy.get('[data-testid="task-item"]').then(($items) => {
      expect($items.length).to.equal(3);
    });
  });

  it('completes previously created urgent task', () => {
    connect();

    cy.contains('[data-testid="task-item"]', 'Срочная задача').within(() => {
      cy.get('[data-testid="complete-btn"]').click();
    });
    cy.contains('[data-testid="task-item"]', 'Срочная задача').should('have.class', 'done');
  });

  it('exports tasks to JSON via UI', () => {
    cy.request('POST', '/reset').its('status').should('eq', 204);
    connect();

    cy.get('[data-testid="export-btn"]').click();
    cy.get('[data-testid="export-status"]').should('contain', 'Экспортировано задач: 2');
  });

  it('syncs tasks with external CRM service', () => {
    cy.env(['API_KEY']).then(({ API_KEY }) => {
      cy.request({
        method: 'GET',
        url: '/tasks/external-sync',
        headers: { 'x-api-key': API_KEY },
        log: false,
        failOnStatusCode: false
      }).then(({ status }) => {
        expect(status).to.equal(200);
      });
    });
  });
});