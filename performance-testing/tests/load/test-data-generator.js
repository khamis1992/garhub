const { faker } = require('@faker-js/faker');

module.exports = {
  // Generate random user data for registration
  setRandomUserData(requestContext, events, done) {
    const userData = {
      email: faker.internet.email(),
      password: 'TestPassword123!',
      firstName: faker.person.firstName(),
      lastName: faker.person.lastName(),
      companyName: faker.company.name(),
      phone: `+971${faker.string.numeric(9)}`,
      role: Math.random() > 0.8 ? 'dealer' : 'customer',
      address: {
        street: faker.location.streetAddress(),
        city: faker.location.city(),
        state: 'Dubai',
        zipCode: faker.location.zipCode(),
        country: 'UAE'
      }
    };

    requestContext.vars.user = userData;
    return done();
  },

  // Set login credentials from generated users
  setLoginCredentials(requestContext, events, done) {
    const userEmail = `testuser${Math.floor(Math.random() * 1000)}@example.com`;
    requestContext.vars.email = userEmail;
    requestContext.vars.password = 'TestPassword123!';
    return done();
  },

  // Generate profile update data
  setProfileUpdateData(requestContext, events, done) {
    const updateData = {
      firstName: faker.person.firstName(),
      lastName: faker.person.lastName(),
      phone: `+971${faker.string.numeric(9)}`,
      companyName: faker.company.name()
    };

    requestContext.vars.profileUpdate = updateData;
    return done();
  },

  // Generate random VIN numbers for testing
  generateRandomVIN() {
    const vinChars = '0123456789ABCDEFGHJKLMNPRSTUVWXYZ';
    let vin = '';

    // VIN structure: WMI (3) + VDS (6) + VIS (8)
    for (let i = 0; i < 17; i++) {
      if (i === 8) {
        // Year digit (10th character)
        vin += 'L'; // 2020
      } else if (i === 9) {
        // Plant code
        vin += 'A';
      } else {
        vin += vinChars.charAt(Math.floor(Math.random() * vinChars.length));
      }
    }

    return vin;
  },

  // Generate random search queries
  generateRandomSearchQuery() {
    const queries = [
      'oil filter',
      'brake pads',
      'spark plugs',
      'air filter',
      'fuel filter',
      'alternator',
      'starter motor',
      'water pump',
      'radiator',
      'shock absorbers',
      'clutch kit',
      'timing belt',
      'battery',
      'headlight bulb',
      'wiper blades'
    ];

    return queries[Math.floor(Math.random() * queries.length)];
  },

  // Generate random filters for search
  generateRandomFilters() {
    const filters = {
      priceMin: Math.floor(Math.random() * 100) + 10,
      priceMax: Math.floor(Math.random() * 900) + 100,
      inStock: Math.random() > 0.3,
      featured: Math.random() > 0.7,
      category: Math.floor(Math.random() * 50) + 1,
      brand: Math.floor(Math.random() * 100) + 1,
      rating: Math.floor(Math.random() * 2) + 3
    };

    // Only include non-zero values
    return Object.fromEntries(
      Object.entries(filters).filter(([key, value]) => value !== 0 && value !== false)
    );
  },

  // Generate order data
  generateOrderData(requestContext, events, done) {
    const orderData = {
      items: [
        {
          partId: Math.floor(Math.random() * 1000) + 1,
          quantity: Math.floor(Math.random() * 5) + 1,
          unitPrice: (Math.random() * 500 + 20).toFixed(2)
        }
      ],
      shippingAddress: {
        street: faker.location.streetAddress(),
        city: faker.location.city(),
        state: 'Dubai',
        zipCode: faker.location.zipCode(),
        country: 'UAE'
      },
      paymentMethod: 'credit_card',
      notes: faker.lorem.sentence()
    };

    requestContext.vars.order = orderData;
    return done();
  },

  // Generate bulk import data
  generateBulkData(requestContext, events, done) {
    const recordCount = Math.floor(Math.random() * 500) + 100;
    const bulkData = {
      format: 'csv',
      data: this.generateCSVData(recordCount)
    };

    requestContext.vars.bulkData = bulkData;
    return done();
  },

  // Generate CSV data for bulk operations
  generateCSVData(recordCount) {
    const headers = 'part_number,quantity,base_price,condition,description,location\n';
    const rows = [];

    for (let i = 0; i < recordCount; i++) {
      const partNumber = `PART${Math.floor(Math.random() * 999999).toString().padStart(6, '0')}`;
      const quantity = Math.floor(Math.random() * 100) + 1;
      const basePrice = (Math.random() * 1000 + 10).toFixed(2);
      const condition = ['new', 'used', 'refurbished'][Math.floor(Math.random() * 3)];
      const description = `Auto part ${i + 1} - ${faker.lorem.words(5)}`;
      const location = 'Dubai Warehouse';

      rows.push(`${partNumber},${quantity},${basePrice},${condition},"${description}",${location}`);
    }

    return headers + rows.join('\n');
  },

  // Select random user for concurrent testing
  selectRandomDealer(requestContext, events, done) {
    const userId = Math.floor(Math.random() * 100) + 1;
    requestContext.vars.dealerId = userId;
    requestContext.vars.email = `dealer${userId}@example.com`;
    requestContext.vars.password = 'TestPassword123!';
    return done();
  },

  // Generate random VIN for testing
  generateRandomVIN() {
    const vinChars = '0123456789ABCDEFGHJKLMNPRSTUVWXYZ';
    let vin = '';

    // Generate valid VIN structure
    for (let i = 0; i < 17; i++) {
      if (i === 8) {
        vin += 'L'; // Year 2020
      } else if (i === 9) {
        vin += 'A'; // Plant code
      } else {
        vin += vinChars.charAt(Math.floor(Math.random() * vinChars.length));
      }
    }

    return vin;
  }
};