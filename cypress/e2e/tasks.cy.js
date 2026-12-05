describe('Tests without authentucation', () =>{
    beforeEach(() => {
        cy.request('POST', '/reset');
        cy.visit('');
    });

    it('Authenctication with incorrect API key', () => {
        cy.get('[data-testid="api-key-input"]').type('some api key');
        cy.get('[data-testid="connect-btn"]').click();
        cy.get('[data-testid="auth-error"]').contains('Ошибка авторизации: неверный API ключ').should('be.visible');
        cy.get('[data-testid="stats-summary"]').should('not.be.visible');
        cy.get('[data-testid="add-task-form"]').should('not.be.visible');
  });
});

describe('Tests demanding authentication', () => {
    beforeEach(() => {
        cy.login();
    });

  it('Authenctication with correct API key', () => {
    cy.get('[data-testid="stats-summary"]').should('be.visible');
    cy.get('[data-testid="add-task-form"]').should('be.visible');
    cy.get('[data-testid="task-item"]').should('have.length', 2);
    cy.get('[data-testid="stats-summary"]')
      .should('contain.text', 'Всего: 2')
      .and('contain.text', 'Выполнено: 0')
      .and('contain.text', 'В работе: 2');
  });

  it('Create task updates info', () => {
    cy.get('[data-testid="new-task-input"]').type('Новая задача 1');
    cy.get('[data-testid="add-task-btn"]').click();
    cy.get('[data-testid="stats-summary"]').should('contain.text', 'Всего: 3');
    cy.contains('[data-testid="task-title"]', 'Новая задача 1').should('be.visible');
    });

  it('Completed task updates the counter', () => {
    cy.contains('[data-testid="task-title"]', 'Изучить Git flow')
    .closest('[data-testid="task-item"]')
    .find('[data-testid="complete-btn"]').click();
    cy.contains('[data-testid="task-title"]', 'Изучить Git flow')
    .closest('[data-testid="task-item"]')
    .find('[data-testid="complete-btn"]').should('contain.text', 'Выполнено');
    cy.get('[data-testid="stats-summary"]').should('contain.text', 'Выполнено: 1');
    cy.get('[data-testid="stats-summary"]').should('contain.text', 'В работе: 1');
  });
});