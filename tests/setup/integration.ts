import { config } from 'dotenv';
import { Pool } from 'pg';
import Redis from 'ioredis';

// Load test environment
config({ path: '.env.test' });

// Test database connection
let testDb: Pool;
let testRedis: Redis;

beforeAll(async () => {
  // Initialize test database
  testDb = new Pool({
    host: process.env.TEST_DB_HOST || 'localhost',
    port: parseInt(process.env.TEST_DB_PORT || '5433'),
    database: process.env.TEST_DB_NAME || 'garhub_test',
    user: process.env.TEST_DB_USER || 'test_user',
    password: process.env.TEST_DB_PASSWORD || 'test_password',
    ssl: false,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  });

  // Initialize test Redis
  testRedis = new Redis({
    host: process.env.TEST_REDIS_HOST || 'localhost',
    port: parseInt(process.env.TEST_REDIS_PORT || '6380'),
    retryDelayOnFailover: 100,
    enableReadyCheck: false,
    maxRetriesPerRequest: null,
  });

  // Test connections
  await testDb.query('SELECT NOW()');
  await testRedis.ping();

  console.log('✅ Integration test environment ready');

  // Make available to tests
  global.testDb = testDb;
  global.testRedis = testRedis;
});

afterAll(async () => {
  // Clean up connections
  if (testDb) {
    await testDb.end();
  }
  if (testRedis) {
    await testRedis.quit();
  }
  console.log('🧹 Integration test environment cleaned up');
});

beforeEach(async () => {
  // Clean database before each test
  const tables = [
    'audit_logs',
    'order_items',
    'orders',
    'inventory_changes',
    'parts',
    'vehicles',
    'user_sessions',
    'users',
    'tenants'
  ];

  for (const table of tables) {
    await testDb.query(`TRUNCATE TABLE ${table} RESTART IDENTITY CASCADE`);
  }

  // Clear Redis
  await testRedis.flushall();
});

// Test data seeding helpers
global.seedTestData = {
  async createTenant(overrides = {}) {
    const tenant = {
      id: 'test-tenant-1',
      name: 'Test Auto Parts',
      domain: 'test.garhub.com',
      settings: {},
      created_at: new Date(),
      updated_at: new Date(),
      ...overrides
    };

    await testDb.query(`
      INSERT INTO tenants (id, name, domain, settings, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6)
    `, [tenant.id, tenant.name, tenant.domain, JSON.stringify(tenant.settings), tenant.created_at, tenant.updated_at]);

    return tenant;
  },

  async createUser(overrides = {}) {
    const user = {
      id: `user-${Date.now()}`,
      tenant_id: 'test-tenant-1',
      email: `test-${Date.now()}@example.com`,
      password_hash: '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj6ukx.LFvO.', // 'TestPassword123!'
      first_name: 'Test',
      last_name: 'User',
      phone: '+971500000000',
      role: 'dealer_manager',
      is_active: true,
      email_verified: true,
      created_at: new Date(),
      updated_at: new Date(),
      ...overrides
    };

    await testDb.query(`
      INSERT INTO users (id, tenant_id, email, password_hash, first_name, last_name, phone, role, is_active, email_verified, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
    `, [user.id, user.tenant_id, user.email, user.password_hash, user.first_name, user.last_name, user.phone, user.role, user.is_active, user.email_verified, user.created_at, user.updated_at]);

    return user;
  },

  async createPart(overrides = {}) {
    const part = {
      id: `part-${Date.now()}`,
      tenant_id: 'test-tenant-1',
      part_number: `PART-${Date.now()}`,
      name: 'Test Part',
      description: 'Test Part Description',
      brand: 'TestBrand',
      category: 'Engine',
      price: 100.00,
      quantity: 50,
      compatibility: {
        makes: ['Toyota', 'Honda'],
        models: ['Camry', 'Accord'],
        years: [2020, 2021, 2022, 2023, 2024]
      },
      created_at: new Date(),
      updated_at: new Date(),
      ...overrides
    };

    await testDb.query(`
      INSERT INTO parts (id, tenant_id, part_number, name, description, brand, category, price, quantity, compatibility, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
    `, [part.id, part.tenant_id, part.part_number, part.name, part.description, part.brand, part.category, part.price, part.quantity, JSON.stringify(part.compatibility), part.created_at, part.updated_at]);

    return part;
  },

  async createVehicle(overrides = {}) {
    const vehicle = {
      id: `vehicle-${Date.now()}`,
      vin: '1HGCM82633A000000',
      make: 'Toyota',
      model: 'Camry',
      year: 2022,
      trim: 'LE',
      engine: '2.5L I4',
      transmission: 'Automatic',
      created_at: new Date(),
      updated_at: new Date(),
      ...overrides
    };

    await testDb.query(`
      INSERT INTO vehicles (id, vin, make, model, year, trim, engine, transmission, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    `, [vehicle.id, vehicle.vin, vehicle.make, vehicle.model, vehicle.year, vehicle.trim, vehicle.engine, vehicle.transmission, vehicle.created_at, vehicle.updated_at]);

    return vehicle;
  }
};