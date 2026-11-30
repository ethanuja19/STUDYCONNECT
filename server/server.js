const config = require('./config/env');
const connectDB = require('./config/db');
const app = require('./app');

async function startServer() {
  try {
    await connectDB();
    app.listen(config.port, () => {
      console.log(`SkillConnect server running at http://localhost:${config.port}`);
      console.log(
        config.paymentSecretKey
          ? 'Payment mode: Stripe Test Mode configured.'
          : 'Payment mode: Local Development Mock Checkout (no external keys set).'
      );
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

startServer();
