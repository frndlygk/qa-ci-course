// QUARANTINE: BUG-404)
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