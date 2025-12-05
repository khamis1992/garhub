module.exports = {
  // Generate test data for load testing
  generateTestUser: function() {
    const emails = [
      'dealer1@test.com',
      'dealer2@test.com',
      'dealer3@test.com',
      'dealer4@test.com',
      'dealer5@test.com',
      'service1@test.com',
      'service2@test.com',
      'wholesaler1@test.com',
      'wholesaler2@test.com',
      'retailer1@test.com'
    ];

    return {
      email: emails[Math.floor(Math.random() * emails.length)],
      password: 'LoadTestPassword123!'
    };
  },

  generateVehicleData: function() {
    const vehicles = [
      { vin: '1HGCM82633A000001', make: 'Toyota', model: 'Camry', year: '2022' },
      { vin: '2HGCM82633A000002', make: 'Honda', model: 'Accord', year: '2022' },
      { vin: '3HGCM82633A000003', make: 'Nissan', model: 'Altima', year: '2023' },
      { vin: '4HGCM82633A000004', make: 'Ford', model: 'F-150', year: '2022' },
      { vin: '5HGCM82633A000005', make: 'Chevrolet', model: 'Silverado', year: '2023' },
      { vin: '6HGCM82633A000006', make: 'BMW', model: 'X5', year: '2022' },
      { vin: '7HGCM82633A000007', make: 'Mercedes', model: 'C-Class', year: '2023' },
      { vin: '8HGCM82633A000008', make: 'Audi', model: 'A4', year: '2022' },
      { vin: '9HGCM82633A000009', make: 'Lexus', model: 'RX', year: '2023' },
      { vin: '1HGCM82633A000010', make: 'Infinity', model: 'Q50', year: '2022' }
    ];

    return vehicles[Math.floor(Math.random() * vehicles.length)];
  },

  generatePartData: function() {
    const parts = [
      { name: 'Brake Pads', category: 'Brakes', brand: 'Brembo' },
      { name: 'Oil Filter', category: 'Filters', brand: 'Bosch' },
      { name: 'Spark Plugs', category: 'Ignition', brand: 'NGK' },
      { name: 'Air Filter', category: 'Filters', brand: 'Mann' },
      { name: 'Fuel Filter', category: 'Filters', brand: 'Bosch' },
      { name: 'Clutch Kit', category: 'Clutch', brand: 'Sachs' },
      { name: 'Shock Absorbers', category: 'Suspension', brand: 'KYB' },
      { name: 'Alternator', category: 'Electrical', brand: 'Denso' },
      { name: 'Starter Motor', category: 'Electrical', brand: 'Bosch' },
      { name: 'Radiator', category: 'Cooling', brand: 'Behr' }
    ];

    return parts[Math.floor(Math.random() * parts.length)];
  },

  // Main processor function for Artillery
  processScenario: function(scenarioSpec, ee, helpers) {
    const testUser = this.generateTestUser();
    const vehicleData = this.generateVehicleData();
    const partData = this.generatePartData();

    // Set variables for the scenario
    scenarioSpec.vars.email = testUser.email;
    scenarioSpec.vars.password = testUser.password;
    scenarioSpec.vars.vin = vehicleData.vin;
    scenarioSpec.vars.make = vehicleData.make;
    scenarioSpec.vars.model = vehicleData.model;
    scenarioSpec.vars.year = vehicleData.year;
    scenarioSpec.vars.partName = partData.name;
    scenarioSpec.vars.partCategory = partData.category;
    scenarioSpec.vars.partBrand = partData.brand;

    return scenarioSpec;
  },

  // Generate CSV data for payload
  generateTestDataCSV: function() {
    const csvRows = [];
    const headers = 'email,password,vin,make,model,year\n';
    csvRows.push(headers);

    for (let i = 0; i < 1000; i++) {
      const user = this.generateTestUser();
      const vehicle = this.generateVehicleData();

      csvRows.push(`${user.email},${user.password},${vehicle.vin},${vehicle.make},${vehicle.model},${vehicle.year}\n`);
    }

    return csvRows.join('');
  }
};