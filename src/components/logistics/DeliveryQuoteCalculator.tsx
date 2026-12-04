'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowUpDown,
  Scale,
  X,
  Compass,
  ChevronDown,
  ChevronUp,
  RotateCw,
  Navigation,
  Clock,
  CheckCircle2,
  Bike,
  Truck,
  Check,
  Zap,
  AlertCircle,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { LocationSearchBar, LocationItem } from './LocationSearchBar';
import {
  CANONICAL_VEHICLE_TIERS,
  calculateDeliveryQuote,
  DeliveryQuote,
  VehicleOption,
} from '@/lib/logistics/pricing';

export interface RouteData {
  distanceKm: number;
  distanceMeters: number;
  durationSeconds: number;
  durationMins: number;
  coordinates: Array<[number, number]>;
  steps?: Array<{ instruction: string; distanceMeters: number; durationSeconds?: number }>;
  engine?: string;
  warning?: string;
}

export const DeliveryQuoteCalculator: React.FC = () => {
  // 1. Canonical State Architecture (Single Source of Truth)
  // Strict Zero-Ghost-State: Every initial value is null / uncalculated
  const [pickup, setPickup] = useState<LocationItem | null>(null);
  const [drop, setDrop] = useState<LocationItem | null>(null);
  const [selectedTierId, setSelectedTierId] = useState<string>('tier_1_bike');
  const [cargoWeightKg, setCargoWeightKg] = useState<number | null>(null);
  const [weightInputStr, setWeightInputStr] = useState<string>('');

  const [routeData, setRouteData] = useState<RouteData | null>(null);
  const [isRouting, setIsRouting] = useState<boolean>(false);
  const [routingError, setRoutingError] = useState<string>('');
  const [showManeuvers, setShowManeuvers] = useState<boolean>(false);

  const [quote, setQuote] = useState<DeliveryQuote | null>(null);

  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [isBooking, setIsBooking] = useState<boolean>(false);
  const [bookingConfirmed, setBookingConfirmed] = useState<boolean>(false);

  const selectedVehicle =
    CANONICAL_VEHICLE_TIERS[selectedTierId] || CANONICAL_VEHICLE_TIERS.tier_1_bike;

  const hasValidRoute =
    routeData?.distanceKm != null && routeData.distanceKm > 0 && isFinite(routeData.distanceKm);
  const hasValidWeight =
    cargoWeightKg != null && cargoWeightKg > 0 && isFinite(cargoWeightKg);
  const isReady = hasValidRoute && hasValidWeight && quote != null;

  // 2. Atomic Swap Action: Pickup <-> Drop
  const handleSwapLocations = (e?: React.MouseEvent) => {
    e?.preventDefault();
    const prevPickup = pickup;
    const prevDrop = drop;
    setPickup(prevDrop);
    setDrop(prevPickup);
  };

  // 3. "Use Current Location" Geolocation Action
  const handleUseCurrentLocation = async () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18`
          );
          if (res.ok) {
            const data = await res.json();
            const loc: LocationItem = {
              name: data.display_name?.split(',')[0] || 'Current Location',
              displayName: data.display_name,
              address: data.display_name,
              formattedAddress: data.display_name,
              lat,
              lng,
              category: 'live_gps',
              categoryLabel: 'Live GPS Pinpoint',
              source: 'browser_geolocation',
            };
            setPickup(loc);
            setIsLocating(false);
            return;
          }
        } catch {
          // Fallback
        }

        const fallbackLoc: LocationItem = {
          name: 'My Current Location',
          address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
          formattedAddress: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
          lat,
          lng,
          source: 'browser_geolocation',
        };
        setPickup(fallbackLoc);
        setIsLocating(false);
      },
      (err) => {
        setIsLocating(false);
        alert(`Location acquisition error: ${err.message}`);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // 4. Real Road Route Computation (Google Routes API / OSRM)
  useEffect(() => {
    const hasPickup =
      pickup?.lat != null &&
      pickup?.lng != null &&
      !isNaN(Number(pickup.lat)) &&
      !isNaN(Number(pickup.lng));
    const hasDrop =
      drop?.lat != null &&
      drop?.lng != null &&
      !isNaN(Number(drop.lat)) &&
      !isNaN(Number(drop.lng));

    // Clear route immediately if either location is missing
    if (!hasPickup || !hasDrop) {
      setRouteData(null);
      setRoutingError('');
      return;
    }

    let isMounted = true;
    setIsRouting(true);
    setRoutingError('');

    const startLat = Number(pickup!.lat);
    const startLng = Number(pickup!.lng);
    const endLat = Number(drop!.lat);
    const endLng = Number(drop!.lng);

    fetch(
      `/api/logistics/route?startLng=${startLng}&startLat=${startLat}&endLng=${endLng}&endLat=${endLat}`
    )
      .then((res) => res.json())
      .then((json) => {
        if (!isMounted) return;
        if (json.success && json.data) {
          setRouteData(json.data);
          setRoutingError('');
        } else {
          setRoutingError(json.error || 'Unable to compute turn-by-turn road route');
          setRouteData(null);
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        setRoutingError(err.message || 'Error fetching road route');
        setRouteData(null);
      })
      .finally(() => {
        if (isMounted) setIsRouting(false);
      });

    return () => {
      isMounted = false;
    };
  }, [pickup, drop]);

  // 5. Dynamic, Deterministic Pricing Calculation & Instant Invalidation
  useEffect(() => {
    // Zero-Ghost-Price Guard: Invalidate quote immediately if distance or weight is uncalculated
    if (!routeData?.distanceKm || !cargoWeightKg || cargoWeightKg <= 0) {
      setQuote(null);
      return;
    }

    const calculated = calculateDeliveryQuote({
      distanceKm: routeData.distanceKm,
      weightKg: cargoWeightKg,
      vehicleOrTier: selectedTierId,
    });

    setQuote(calculated);
  }, [routeData?.distanceKm, cargoWeightKg, selectedTierId]);

  // 6. Submit / Book Action
  const handleConfirmBooking = async () => {
    if (!pickup?.lat || !drop?.lat || !routeData || !cargoWeightKg || !quote) {
      alert('Please specify pickup, drop destination, and shipment weight before booking.');
      return;
    }

    setIsBooking(true);
    setTimeout(() => {
      setIsBooking(false);
      setBookingConfirmed(true);
    }, 800);
  };

  return (
    <div className="w-full max-w-4xl mx-auto p-4 sm:p-6 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Logistics Delivery & Fare Calculator
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Google Places (New) pinpoint place selection &bull; Real road driving distance &bull; Deterministic weight-based quotes
          </p>
        </div>

        {/* Live Status Pill */}
        <div className="flex items-center gap-2">
          {quote ? (
            <div className="px-3.5 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold font-mono">
              Quote Ready &bull; ₹{quote.totalPrice}
            </div>
          ) : (
            <div className="px-3.5 py-1.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200 text-xs font-medium">
              {!pickup || !drop
                ? 'Select Origin & Destination'
                : !cargoWeightKg
                ? 'Enter Cargo Weight'
                : isRouting
                ? 'Computing Road Route...'
                : 'Awaiting Inputs'}
            </div>
          )}
        </div>
      </div>

      {/* Grid: Inputs & Map Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Location Inputs & Weight Stepper */}
        <div className="lg:col-span-6 space-y-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl p-5 space-y-4">
            {/* Origin Search */}
            <div>
              <div className="flex items-center justify-between mb-1.5 px-1">
                <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-100" />
                  Pickup Location
                </span>
                {pickup && (
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                    Selected
                  </span>
                )}
              </div>
              <LocationSearchBar
                placeholder="Search pickup building, landmark, or street..."
                value={pickup}
                biasCoords={drop?.lat ? { lat: Number(drop.lat), lng: Number(drop.lng) } : null}
                onSelect={(item) => setPickup(item)}
                onLocateMe={handleUseCurrentLocation}
                isLocating={isLocating}
              />
            </div>

            {/* Swap Button Divider */}
            <div className="flex items-center justify-between px-2">
              <div className="h-px bg-slate-100 flex-1 ml-4 mr-2" />
              <button
                type="button"
                onClick={handleSwapLocations}
                className="p-2 rounded-full bg-slate-50 hover:bg-blue-50 hover:text-blue-600 text-slate-500 border border-slate-200 shadow-sm transition-all active:rotate-180 duration-200 cursor-pointer"
                title="Swap pickup and drop destinations"
                aria-label="Swap pickup and drop destinations"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
              </button>
              <div className="h-px bg-slate-100 flex-1 mr-4 ml-2" />
            </div>

            {/* Destination Search */}
            <div>
              <div className="flex items-center justify-between mb-1.5 px-1">
                <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500 ring-4 ring-red-100" />
                  Drop Destination
                </span>
                {drop && (
                  <span className="text-[10px] font-bold text-red-700 bg-red-50 px-2 py-0.5 rounded-full border border-red-100">
                    Selected
                  </span>
                )}
              </div>
              <LocationSearchBar
                placeholder="Search drop building, complex, or PIN code..."
                value={drop}
                biasCoords={pickup?.lat ? { lat: Number(pickup.lat), lng: Number(pickup.lng) } : null}
                onSelect={(item) => setDrop(item)}
              />
            </div>

            {/* Shipment Weight Input */}
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Scale className="w-3.5 h-3.5 text-blue-600" />
                  <span>Shipment Cargo Weight</span>
                </label>
                {cargoWeightKg != null && cargoWeightKg > 0 ? (
                  <span className="text-[11px] font-bold text-blue-700 bg-blue-50 border border-blue-200/60 px-2.5 py-0.5 rounded-full font-mono">
                    {cargoWeightKg} kg
                  </span>
                ) : (
                  <span className="text-[10px] text-amber-600 font-semibold">
                    Required for fare calculation
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    type="number"
                    min="0.1"
                    max="20000"
                    step="0.5"
                    placeholder="Enter cargo weight in kg (e.g. 15)..."
                    value={weightInputStr}
                    onChange={(e) => {
                      const val = e.target.value;
                      setWeightInputStr(val);
                      const num = parseFloat(val);
                      if (val === '' || isNaN(num) || num <= 0) {
                        setCargoWeightKg(null);
                      } else {
                        setCargoWeightKg(num);
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50/50 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                  />
                  {weightInputStr && (
                    <button
                      type="button"
                      onClick={() => {
                        setWeightInputStr('');
                        setCargoWeightKg(null);
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-slate-600 cursor-pointer"
                      aria-label="Clear weight"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Quick Weight Chips */}
                <div className="flex items-center gap-1">
                  {[5, 15, 50, 200].map((kg) => (
                    <button
                      key={kg}
                      type="button"
                      onClick={() => {
                        setWeightInputStr(String(kg));
                        setCargoWeightKg(kg);
                      }}
                      className={`text-xs font-bold px-2.5 py-2 rounded-xl border transition-all cursor-pointer ${
                        cargoWeightKg === kg
                          ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {kg}k
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Route Status / Telemetry Bar */}
            {routeData && (
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <div className="flex items-center gap-3">
                  <span className="font-bold text-slate-800 font-mono">
                    {routeData.distanceKm} km
                  </span>
                  <span className="text-slate-400">&bull;</span>
                  <span className="font-bold text-emerald-600 font-mono">
                    {routeData.durationMins} mins
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono hidden sm:inline">
                    ({routeData.engine || 'Routes API'})
                  </span>
                </div>

                {routeData.steps && routeData.steps.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowManeuvers(!showManeuvers)}
                    className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
                  >
                    <span>{routeData.steps.length} Steps</span>
                    {showManeuvers ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </div>
            )}

            {/* Turn-by-Turn Maneuvers Drawer */}
            {showManeuvers && routeData?.steps && (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 max-h-56 overflow-y-auto space-y-2 text-xs">
                <div className="font-bold text-slate-700 text-[11px] uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 text-blue-600" />
                  Turn-by-Turn Road Directions
                </div>
                {routeData.steps.map((st, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2 py-1 border-b border-slate-200/60 last:border-none"
                  >
                    <span className="w-4 h-4 rounded-full bg-slate-200 text-slate-600 font-mono text-[10px] flex items-center justify-center flex-shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <span className="font-semibold text-slate-800 block truncate">
                        {st.instruction}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {st.distanceMeters}m
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {routingError && (
              <div className="text-xs text-amber-700 bg-amber-50 p-3 rounded-2xl border border-amber-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{routingError}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Route Map Preview & Fare Breakdown */}
        <div className="lg:col-span-6 space-y-4">
          {/* Visual Route Canvas */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden p-5 flex flex-col justify-between min-h-[300px]">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-blue-600" />
                Road Route Geometry
              </span>
              {routeData ? (
                <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                  {routeData.distanceKm} km road route
                </span>
              ) : (
                <span className="text-[10px] text-slate-400">No active route</span>
              )}
            </div>

            {/* SVG Vector Route Display */}
            <div className="relative w-full h-48 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-center overflow-hidden">
              {routeData && pickup && drop ? (
                <svg className="w-full h-full p-4" viewBox="0 0 400 160">
                  <defs>
                    <linearGradient id="routeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#10b981" />
                      <stop offset="50%" stopColor="#3b82f6" />
                      <stop offset="100%" stopColor="#ef4444" />
                    </linearGradient>
                  </defs>

                  {/* Curving Road Polyline */}
                  <path
                    d="M 50 110 C 120 40, 220 140, 350 50"
                    fill="none"
                    stroke="#1e3a8a"
                    strokeWidth="10"
                    strokeLinecap="round"
                    opacity="0.2"
                  />
                  <path
                    d="M 50 110 C 120 40, 220 140, 350 50"
                    fill="none"
                    stroke="url(#routeGradient)"
                    strokeWidth="5"
                    strokeLinecap="round"
                  />

                  {/* Origin Pin */}
                  <circle cx="50" cy="110" r="10" fill="#10b981" stroke="#ffffff" strokeWidth="3" />
                  <text x="50" y="140" textAnchor="middle" fontSize="10" fontWeight="bold" fill="#047857">
                    Pickup (P)
                  </text>

                  {/* Destination Pin */}
                  <circle cx="350" cy="50" r="10" fill="#ef4444" stroke="#ffffff" strokeWidth="3" />
                  <text x="350" y="80" textAnchor="middle" fontSize="10" fontWeight="bold" fill="#b91c1c">
                    Drop (D)
                  </text>

                  {/* Center Distance Badge */}
                  <rect x="155" y="65" width="90" height="26" rx="13" fill="#ffffff" stroke="#3b82f6" strokeWidth="1.5" />
                  <text x="200" y="82" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#1d4ed8">
                    {routeData.distanceKm} km
                  </text>
                </svg>
              ) : (
                <div className="text-center text-slate-400 p-6 space-y-1">
                  <Navigation className="w-8 h-8 mx-auto text-slate-300 stroke-[1.5]" />
                  <p className="text-xs font-semibold text-slate-500">Visual Route Preview</p>
                  <p className="text-[11px] text-slate-400">
                    Select origin and destination to render road driving route
                  </p>
                </div>
              )}
            </div>

            {/* Calculated Fare Breakdown Pill */}
            {quote ? (
              <div className="mt-4 p-4 rounded-2xl bg-gradient-to-br from-blue-50 via-indigo-50/50 to-white border border-blue-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-800 uppercase tracking-wider">
                    Deterministic Fare Breakdown
                  </span>
                  <span className="text-xl font-black text-blue-700 font-mono">
                    ₹{quote.totalPrice}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center pt-2 border-t border-blue-200/60 text-xs">
                  <div className="bg-white/80 p-2 rounded-xl border border-blue-100">
                    <span className="text-[10px] text-slate-400 block font-semibold">Base Fare</span>
                    <span className="font-bold text-slate-800 font-mono">₹{quote.baseFare}</span>
                  </div>
                  <div className="bg-white/80 p-2 rounded-xl border border-blue-100">
                    <span className="text-[10px] text-slate-400 block font-semibold">Distance</span>
                    <span className="font-bold text-slate-800 font-mono">₹{quote.distanceFare}</span>
                  </div>
                  <div className="bg-white/80 p-2 rounded-xl border border-blue-100">
                    <span className="text-[10px] text-slate-400 block font-semibold">Weight Charge</span>
                    <span className="font-bold text-slate-800 font-mono">₹{quote.weightFare}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center text-slate-400 text-xs">
                Zero pre-loaded price &bull; Enter origin, destination, and cargo weight to calculate quote
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Vehicle Tier Selection Cards */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-black text-slate-800 uppercase tracking-wider">
            Available Vehicle Fleet Tiers
          </span>
          <span className="text-xs text-slate-500 font-medium">
            Active: <strong className="text-slate-800">{selectedVehicle.name}</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {Object.values(CANONICAL_VEHICLE_TIERS).map((tier) => {
            const isSelected = selectedTierId === tier.id;
            const isWeightExceeded =
              hasValidWeight && cargoWeightKg != null && cargoWeightKg > tier.maxWeightKg;

            const tierQuote =
              hasValidRoute && hasValidWeight
                ? calculateDeliveryQuote({
                    distanceKm: routeData!.distanceKm,
                    weightKg: cargoWeightKg,
                    vehicleOrTier: tier.id,
                  })
                : null;

            return (
              <button
                key={tier.id}
                type="button"
                disabled={isWeightExceeded}
                onClick={() => setSelectedTierId(tier.id)}
                className={`p-3.5 rounded-2xl border-2 text-left transition-all flex flex-col justify-between ${
                  isWeightExceeded
                    ? 'opacity-40 cursor-not-allowed border-slate-200 bg-slate-100'
                    : isSelected
                    ? 'border-blue-600 bg-blue-50/90 shadow-md ring-2 ring-blue-300 scale-[1.02] cursor-pointer'
                    : 'border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50/80 cursor-pointer'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                        isSelected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {tier.tierNumber === 1 ? (
                        <Bike className="w-4 h-4" />
                      ) : (
                        <Truck className="w-4 h-4" />
                      )}
                    </div>
                    {isSelected && (
                      <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-sm">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                  </div>

                  <div className="font-bold text-xs text-slate-900">{tier.name}</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    {isWeightExceeded ? (
                      <span className="text-red-500 font-semibold flex items-center gap-0.5">
                        <AlertCircle className="w-2.5 h-2.5" /> Exceeds {tier.maxWeightKg}kg
                      </span>
                    ) : (
                      `Max: ${tier.maxWeightKg} kg`
                    )}
                  </div>
                </div>

                <div className="mt-3 pt-2 border-t border-slate-200/60 flex items-baseline justify-between">
                  <span className={`text-sm font-black ${tierQuote ? 'text-slate-900' : 'text-slate-400'}`}>
                    {tierQuote ? `₹${tierQuote.totalPrice}` : '—'}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    ₹{tier.perKmRate}/km
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Action / Confirmation Bar */}
        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4 bg-slate-900 text-white rounded-2xl p-4 shadow-xl">
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-400 flex-shrink-0">
              {selectedVehicle.tierNumber === 1 ? (
                <Bike className="w-5 h-5" />
              ) : (
                <Truck className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="text-xs font-bold text-slate-200">
                {selectedVehicle.name} Selected
              </div>
              <div className="text-base sm:text-lg font-black text-white">
                {isReady && quote ? (
                  <>
                    <span>₹{quote.totalPrice}</span>
                    <span className="text-xs font-normal text-slate-400 ml-2">
                      (Base ₹{quote.baseFare} + Dist ₹{quote.distanceFare} + Wt ₹{quote.weightFare})
                    </span>
                  </>
                ) : (
                  <span className="text-slate-400 text-xs sm:text-sm font-normal">
                    {!hasValidRoute
                      ? 'Select pickup & drop locations'
                      : !hasValidWeight
                      ? 'Enter shipment weight to calculate fare'
                      : 'Calculating road route...'}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleConfirmBooking}
            disabled={!isReady || isBooking}
            className={`w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-xl font-black text-sm transition-all shadow-lg flex items-center justify-center gap-2 ${
              isReady && !isBooking
                ? 'bg-blue-600 hover:bg-blue-500 active:scale-[0.98] shadow-blue-600/30 text-white cursor-pointer'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
            }`}
          >
            <Zap className="w-4 h-4 fill-current" />
            <span>
              {isBooking
                ? 'Dispatching...'
                : !isReady
                ? 'Enter Weight & Route to Book'
                : `Confirm & Book ${selectedVehicle.name} • ₹${quote?.totalPrice}`}
            </span>
          </button>
        </div>
      </div>

      {/* Confirmation Modal */}
      {bookingConfirmed && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full text-center shadow-2xl border border-slate-200">
            <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <h3 className="text-xl font-black text-slate-900">Delivery Request Placed!</h3>
            <p className="text-xs text-slate-500 mt-1 mb-4 leading-relaxed">
              Order confirmed and dispatched for{' '}
              <strong className="text-slate-800">{selectedVehicle.name}</strong>.
            </p>

            {quote && (
              <div className="p-3 bg-slate-50 rounded-2xl text-left border border-slate-100 text-xs space-y-1 mb-4">
                <div className="flex justify-between font-bold text-slate-800">
                  <span>Total Amount</span>
                  <span className="text-blue-700 font-mono">₹{quote.totalPrice}</span>
                </div>
                <div className="text-[10px] text-slate-500">
                  Distance: {routeData?.distanceKm} km &bull; Weight: {cargoWeightKg} kg
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setBookingConfirmed(false)}
              className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold text-xs hover:bg-blue-700 transition cursor-pointer shadow-lg shadow-blue-600/30"
            >
              Close Confirmation
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
