// scripts/verify-logistics.js
// Automated verification suite for Logistics Delivery Architecture

import assert from 'node:assert';
import http from 'node:http';
import {
  calculateDeliveryQuote,
  CANONICAL_VEHICLE_TIERS,
  WEIGHT_TIER_CONFIG,
} from '../src/lib/logistics/pricing.ts';

console.log('--- RUNNING LOGISTICS DELIVERY SUITE VERIFICATION ---');

let passed = 0;
let failed = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] ${name}`);
    console.error(`       Error: ${err.message}`);
    failed++;
  }
}

async function runAsyncTest(name, fn) {
  try {
    await fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] ${name}`);
    console.error(`       Error: ${err.message}`);
    failed++;
  }
}

// 1. Strict Guard Clauses & Zero-Ghost-State Verification
runTest('Guard: Zero or negative distance returns null (Zero Ghost State)', () => {
  assert.strictEqual(calculateDeliveryQuote({ distanceKm: 0, weightKg: 10 }), null);
  assert.strictEqual(calculateDeliveryQuote({ distanceKm: -5, weightKg: 10 }), null);
  assert.strictEqual(calculateDeliveryQuote({ distanceKm: null, weightKg: 10 }), null);
  assert.strictEqual(calculateDeliveryQuote({ distanceKm: undefined, weightKg: 10 }), null);
});

runTest('Guard: Zero or negative weight returns null (Zero Ghost State)', () => {
  assert.strictEqual(calculateDeliveryQuote({ distanceKm: 10, weightKg: 0 }), null);
  assert.strictEqual(calculateDeliveryQuote({ distanceKm: 10, weightKg: -2 }), null);
  assert.strictEqual(calculateDeliveryQuote({ distanceKm: 10, weightKg: null }), null);
  assert.strictEqual(calculateDeliveryQuote({ distanceKm: 10, weightKg: undefined }), null);
  assert.strictEqual(calculateDeliveryQuote({ distanceKm: 10, weightKg: NaN }), null);
});

runTest('Guard: Missing or invalid parameter objects return null', () => {
  assert.strictEqual(calculateDeliveryQuote({}), null);
  assert.strictEqual(calculateDeliveryQuote({ distanceKm: NaN, weightKg: 5 }), null);
  assert.strictEqual(calculateDeliveryQuote({ distanceKm: 10, weightKg: Infinity }), null);
});

// 2. Pure Pricing Engine Accuracy Across All Tiers
runTest('Pricing: Tier 1 Bike Courier transparent calculation', () => {
  // Case A: Within base allowance (2kg <= 5kg)
  const quoteA = calculateDeliveryQuote({
    distanceKm: 10,
    weightKg: 2,
    vehicleOrTier: 'tier_1_bike',
  });
  assert.ok(quoteA !== null);
  assert.strictEqual(quoteA.baseFare, 40);
  assert.strictEqual(quoteA.distanceFare, 100); // 10km * 10
  assert.strictEqual(quoteA.weightFare, 0);
  assert.strictEqual(quoteA.totalPrice, 140); // 40 + 100 + 0
  assert.strictEqual(quoteA.isOverweight, false);

  // Case B: Excess weight (15kg > 5kg base allowance)
  const quoteB = calculateDeliveryQuote({
    distanceKm: 10,
    weightKg: 15,
    vehicleOrTier: 'tier_1_bike',
  });
  assert.ok(quoteB !== null);
  assert.strictEqual(quoteB.baseFare, 40);
  assert.strictEqual(quoteB.distanceFare, 100);
  assert.strictEqual(quoteB.weightFare, (15 - 5) * 4); // 10 * 4 = 40
  assert.strictEqual(quoteB.totalPrice, 180); // 40 + 100 + 40
  assert.strictEqual(quoteB.isOverweight, false);
});

runTest('Pricing: Tier 2 Mini Cargo Van calculation', () => {
  const quoteVan = calculateDeliveryQuote({
    distanceKm: 25,
    weightKg: 100,
    vehicleOrTier: 'tier_2_mini_van',
  });
  assert.ok(quoteVan !== null);
  assert.strictEqual(quoteVan.baseFare, 120);
  assert.strictEqual(quoteVan.distanceFare, 450); // 25 * 18
  assert.strictEqual(quoteVan.weightFare, (100 - 50) * 3); // 50 * 3 = 150
  assert.strictEqual(quoteVan.totalPrice, 720); // 120 + 450 + 150
});

runTest('Pricing: Tier 3 LCV Pickup calculation', () => {
  const quoteLcv = calculateDeliveryQuote({
    distanceKm: 30,
    weightKg: 400,
    vehicleOrTier: 'tier_3_lcv',
  });
  assert.ok(quoteLcv !== null);
  assert.strictEqual(quoteLcv.baseFare, 250);
  assert.strictEqual(quoteLcv.distanceFare, 840); // 30 * 28
  assert.strictEqual(quoteLcv.weightFare, (400 - 200) * 2); // 200 * 2 = 400
  assert.strictEqual(quoteLcv.totalPrice, 1490); // 250 + 840 + 400
});

runTest('Pricing: Tier 4 Medium Box Truck calculation', () => {
  const quoteBox = calculateDeliveryQuote({
    distanceKm: 50,
    weightKg: 1500,
    vehicleOrTier: 'tier_4_medium_box',
  });
  assert.ok(quoteBox !== null);
  assert.strictEqual(quoteBox.baseFare, 600);
  assert.strictEqual(quoteBox.distanceFare, 2500); // 50 * 50
  assert.strictEqual(quoteBox.weightFare, (1500 - 1000) * 1.5); // 500 * 1.5 = 750
  assert.strictEqual(quoteBox.totalPrice, 3850);
});

runTest('Pricing: Overweight flag triggers when weight exceeds physical payload capacity', () => {
  const quoteOverweight = calculateDeliveryQuote({
    distanceKm: 10,
    weightKg: 35, // Bike max is 20kg
    vehicleOrTier: 'tier_1_bike',
  });
  assert.ok(quoteOverweight !== null);
  assert.strictEqual(quoteOverweight.isOverweight, true);

  const quoteNormal = calculateDeliveryQuote({
    distanceKm: 10,
    weightKg: 18,
    vehicleOrTier: 'tier_1_bike',
  });
  assert.ok(quoteNormal !== null);
  assert.strictEqual(quoteNormal.isOverweight, false);
});

// Helper for local HTTP requests
function fetchJson(path) {
  return new Promise((resolve, reject) => {
    http
      .get(`http://localhost:3000${path}`, (res) => {
        let raw = '';
        res.on('data', (c) => (raw += c));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, data: JSON.parse(raw) });
          } catch {
            resolve({ status: res.statusCode, data: raw });
          }
        });
      })
      .on('error', reject);
  });
}

async function main() {
  // 3. API Endpoint Integration Verification
  await runAsyncTest('API: Autocomplete endpoint returns clean data and handles empty input', async () => {
    const emptyRes = await fetchJson('/api/logistics/places/autocomplete?q=');
    assert.strictEqual(emptyRes.status, 200);
    assert.strictEqual(emptyRes.data.success, true);
    assert.strictEqual(emptyRes.data.count, 0);

    const queryRes = await fetchJson('/api/logistics/places/autocomplete?q=Apollo+Hospital');
    assert.strictEqual(queryRes.status, 200);
    assert.strictEqual(queryRes.data.success, true);
    assert.ok(Array.isArray(queryRes.data.data));
    console.log(`       Received ${queryRes.data.data.length} place suggestions for query 'Apollo Hospital'`);
  });

  await runAsyncTest('API: Route endpoint rejects missing coordinates with 400', async () => {
    const errRes = await fetchJson('/api/logistics/route');
    assert.strictEqual(errRes.status, 400);
    assert.strictEqual(errRes.data.success, false);
  });

  await runAsyncTest('API: Route endpoint computes driving route between coordinates', async () => {
    // Bangalore MG Road (12.9756, 77.6066) to Koramangala (12.9344, 77.6289)
    const routeRes = await fetchJson(
      '/api/logistics/route?startLat=12.9756&startLng=77.6066&endLat=12.9344&endLng=77.6289'
    );
    assert.strictEqual(routeRes.status, 200);
    assert.strictEqual(routeRes.data.success, true);
    assert.ok(routeRes.data.data.distanceKm > 0);
    assert.ok(Array.isArray(routeRes.data.data.coordinates));
    console.log(
      `       Calculated road distance: ${routeRes.data.data.distanceKm} km (${routeRes.data.data.engine})`
    );
  });

  console.log('\n=============================================');
  console.log(`TOTAL TESTS: ${passed + failed}`);
  console.log(`PASSED:      ${passed}`);
  console.log(`FAILED:      ${failed}`);
  console.log('=============================================');

  if (failed > 0) {
    process.exit(1);
  } else {
    console.log('ALL LOGISTICS TESTS COMPLETED SUCCESSFULLY.');
    process.exit(0);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
