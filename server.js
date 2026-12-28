const { app, initDb } = require('./app');

const PORT = process.env.PORT || 3000;

async function start() {
  try {
    await initDb();
    app.listen(PORT, () => {
      const storage = process.env.DATABASE_URL ? 'postgres' : 'memory';
      console.log(
        `Server is running on http://localhost:${PORT} (env: ${process.env.APP_ENV || 'local'}, storage: ${storage})`
      );
    });
  } catch (err) {
    console.error('Failed to initialize database:', err.message);
    process.exit(1);
  }
}

start();
