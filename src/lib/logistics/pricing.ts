/**
 * Pure Deterministic Logistics Fare & Pricing Engine
 *
 * Implements strict zero-ghost-price calculation:
 * - If distanceKm <= 0 or weightKg <= 0 or missing, returns null
 * - Never returns pre-loaded dummy numbers or stale quotes
 * - Computes transparent fare breakdown: baseFare + distanceFare + weightFare + surcharges
 */

export interface VehicleOption {
  id: string;
  tierNumber: number;
  name: string;
  subtitle: string;
  maxWeightKg: number;
  effectiveCapacityKg: number;
  baseFare: number;
  perKmRate: number;
  speedKmh: number;
}

export interface WeightTierConfig {
  baseAllowanceKg: number;
  perKgRate: number;
  maxWeightKg: number;
}

export interface DeliveryQuoteBreakdown {
  base: string;
  distance: string;
  weight: string;
  surcharges: string;
}

export interface DeliveryQuote {
  baseFare: number;
  distanceFare: number;
  weightFare: number;
  surcharges: number;
  totalPrice: number;
  currency: string;
  isOverweight: boolean;
  breakdown: DeliveryQuoteBreakdown;
}

export const CANONICAL_VEHICLE_TIERS: Record<string, VehicleOption> = {
  tier_1_bike: {
    id: 'tier_1_bike',
    tierNumber: 1,
    name: 'Bike Courier',
    subtitle: 'Documents & Small Parcels',
    maxWeightKg: 20,
    effectiveCapacityKg: 18,
    baseFare: 40,
    perKmRate: 10,
    speedKmh: 35,
  },
  tier_2_mini_van: {
    id: 'tier_2_mini_van',
    tierNumber: 2,
    name: 'Mini Cargo Van',
    subtitle: 'Cartons & Home Appliances',
    maxWeightKg: 500,
    effectiveCapacityKg: 450,
    baseFare: 120,
    perKmRate: 18,
    speedKmh: 40,
  },
  tier_3_lcv: {
    id: 'tier_3_lcv',
    tierNumber: 3,
    name: 'Pickup / LCV',
    subtitle: 'Furniture & Commercial Goods',
    maxWeightKg: 1500,
    effectiveCapacityKg: 1350,
    baseFare: 250,
    perKmRate: 28,
    speedKmh: 45,
  },
  tier_4_medium_box: {
    id: 'tier_4_medium_box',
    tierNumber: 4,
    name: 'Medium Box Truck',
    subtitle: 'Industrial Freight',
    maxWeightKg: 5000,
    effectiveCapacityKg: 4500,
    baseFare: 600,
    perKmRate: 50,
    speedKmh: 40,
  },
  tier_5_heavy_freight: {
    id: 'tier_5_heavy_freight',
    tierNumber: 5,
    name: 'Heavy Freight',
    subtitle: 'Multi-Ton Bulk Cargo',
    maxWeightKg: 20000,
    effectiveCapacityKg: 18000,
    baseFare: 1500,
    perKmRate: 90,
    speedKmh: 35,
  },
};

export const WEIGHT_TIER_CONFIG: Record<string, WeightTierConfig> = {
  tier_1_bike: { baseAllowanceKg: 5, perKgRate: 4, maxWeightKg: 20 },
  tier_2_mini_van: { baseAllowanceKg: 50, perKgRate: 3, maxWeightKg: 500 },
  tier_3_lcv: { baseAllowanceKg: 200, perKgRate: 2, maxWeightKg: 1500 },
  tier_4_medium_box: { baseAllowanceKg: 1000, perKgRate: 1.5, maxWeightKg: 5000 },
  tier_5_heavy_freight: { baseAllowanceKg: 3000, perKgRate: 1, maxWeightKg: 20000 },
};

/**
 * Pure calculation function for delivery quotes
 *
 * @param params.distanceKm - Real road driving distance in kilometers
 * @param params.weightKg - Shipment cargo weight in kilograms
 * @param params.vehicleOrTier - Vehicle tier ID or tier definition object
 * @returns Fare breakdown object or null if inputs are uncalculated/incomplete
 */
export function calculateDeliveryQuote({
  distanceKm,
  weightKg,
  vehicleOrTier = 'tier_1_bike',
}: {
  distanceKm: number | null | undefined;
  weightKg: number | null | undefined;
  vehicleOrTier?: string | VehicleOption;
}): DeliveryQuote | null {
  // 1. Strict Guard Clauses: Both real positive distance and positive weight are non-negotiable
  if (
    distanceKm == null ||
    weightKg == null ||
    typeof distanceKm !== 'number' ||
    typeof weightKg !== 'number' ||
    !isFinite(distanceKm) ||
    !isFinite(weightKg) ||
    distanceKm <= 0 ||
    weightKg <= 0
  ) {
    return null;
  }

  // 2. Resolve Vehicle Tier Definition
  const tierId =
    typeof vehicleOrTier === 'string'
      ? vehicleOrTier
      : vehicleOrTier?.id || 'tier_1_bike';

  const tierDef = CANONICAL_VEHICLE_TIERS[tierId] || CANONICAL_VEHICLE_TIERS.tier_1_bike;
  const weightCfg = WEIGHT_TIER_CONFIG[tierId] || WEIGHT_TIER_CONFIG.tier_1_bike;

  // Check if cargo weight exceeds vehicle capacity
  const isOverweight = weightKg > tierDef.maxWeightKg;

  // 3. Compute Transparent Fare Components
  const baseFare = tierDef.baseFare;
  const distanceFare = Math.round(distanceKm * tierDef.perKmRate);

  // Weight fare: Free up to base allowance, then charged per kg
  const billableWeightKg = Math.max(0, weightKg - weightCfg.baseAllowanceKg);
  const weightFare = Math.round(billableWeightKg * weightCfg.perKgRate);

  const surcharges = 0;
  const totalPrice = baseFare + distanceFare + weightFare + surcharges;

  return {
    baseFare,
    distanceFare,
    weightFare,
    surcharges,
    totalPrice,
    currency: 'INR',
    isOverweight,
    breakdown: {
      base: `₹${baseFare}`,
      distance: `₹${distanceFare} (${distanceKm.toFixed(1)}km × ₹${tierDef.perKmRate}/km)`,
      weight:
        weightFare > 0
          ? `₹${weightFare} (${billableWeightKg}kg excess × ₹${weightCfg.perKgRate}/kg)`
          : '₹0 (Included in base)',
      surcharges: '₹0',
    },
  };
}
