describe('Task Tracker Stability Suite (Draft)', () => {
  function connect() {
    cy.visit('/');
    cy.env(['API_KEY']).then(({ API_KEY }) => {
      cy.get('[data-testid="api-key-input"]').clear().type(API_KEY, { log: false });
    });
    cy.get('[data-testid="connect-btn"]').click();
    cy.get('[data-testid="app-section"]').should('be.visible');
  }
  
  beforeEach(() => {
    cy.request('POST', '/reset').its('status').should('eq', 204);
  });

  it('creates urgent task and immediately checks count', () => {
    connect();
    const uid = Date.now();
    cy.intercept('POST', '/tasks').as('createTask');
    cy.get('[data-testid="new-task-input"]').type(`Срочная задача ${uid}`);
    cy.get('[data-testid="add-task-btn"]').click();
    cy.wait('@createTask');
    cy.get('[data-testid="task-item"]').should('have.length', 3);
  });

  it('completes previously created urgent task', () => {
    connect();
    const uid = Date.now();
    cy.intercept('POST', '/tasks').as('createTask');
    cy.get('[data-testid="new-task-input"]').type(`Срочная задача ${uid}`);
    cy.get('[data-testid="add-task-btn"]').click();
    cy.wait('@createTask');
    cy.get('[data-testid="task-item"]').should('have.length', 3);

    cy.contains('[data-testid="task-item"]', `Срочная задача ${uid}`).within(() => {
      cy.get('[data-testid="complete-btn"]').click();
    });
    cy.contains('[data-testid="task-item"]', `Срочная задача ${uid}`).should('have.class', 'done');
  });

  it('exports tasks to JSON via UI', () => {
    connect();
    cy.get('[data-testid="export-btn"]').click();
    cy.get('[data-testid="export-status"]').should('contain', 'Экспортировано задач: 2');
  });

  
});