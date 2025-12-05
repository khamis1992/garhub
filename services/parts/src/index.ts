import PartsApp from './app';

// Start the Parts Service
async function main() {
  try {
    const app = new PartsApp();
    await app.start();
  } catch (error) {
    console.error('❌ Failed to start Parts Service:', error);
    process.exit(1);
  }
}

// Run the application
if (require.main === module) {
  main();
}

export default PartsApp;