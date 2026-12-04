import { Metadata } from 'next';
import { DeliveryQuoteCalculator } from '@/components/logistics/DeliveryQuoteCalculator';

export const metadata: Metadata = {
  title: 'Logistics Delivery & Fare Calculator | Real Road Route & Pure Pricing',
  description:
    'Pinpoint Google Places (New) autocomplete, real road network distance via Google Routes API, and pure deterministic delivery quotes with zero ghost prices.',
};

export default function LogisticsPage() {
  return (
    <main className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6">
      <DeliveryQuoteCalculator />
    </main>
  );
}
