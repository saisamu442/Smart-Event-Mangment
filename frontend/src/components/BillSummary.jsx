import { Receipt } from 'lucide-react';
import { formatCurrency } from '../utils/calculations';

export default function BillSummary({ bill, timeSlotLabel }) {
  if (!bill) return null;

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs">
      <div className="flex items-center gap-2 border-b border-zinc-100 pb-3.5">
        <Receipt className="h-4.5 w-4.5 text-amber-700" />
        <h3 className="font-display text-lg font-semibold text-zinc-950">
          Dynamic Bill Summary
        </h3>
      </div>

      <div className="mt-4 space-y-3 text-sm">
        {/* Venue Charge */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-medium text-zinc-900">Venue Rental Charge</p>
            {timeSlotLabel && <p className="text-xs text-zinc-500">{timeSlotLabel}</p>}
          </div>
          <span className="font-semibold text-zinc-900">{formatCurrency(bill.venueCharge)}</span>
        </div>

        {/* Services */}
        {bill.serviceSnapshots && bill.serviceSnapshots.length > 0 && (
          <div className="border-t border-dashed border-zinc-200 pt-3 space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Additional Services
            </p>
            {bill.serviceSnapshots.map((item) => (
              <div key={item.serviceId} className="flex items-start justify-between gap-2 text-xs">
                <div>
                  <p className="font-medium text-zinc-800">{item.name}</p>
                  <p className="text-zinc-500">
                    {formatCurrency(item.unitPrice)} × {item.quantity}{' '}
                    {item.pricingType === 'per-person'
                      ? 'guests'
                      : item.pricingType === 'hourly'
                      ? 'hrs'
                      : 'flat'}
                  </p>
                </div>
                <span className="font-semibold text-zinc-900">{formatCurrency(item.total)}</span>
              </div>
            ))}
          </div>
        )}

        {/* Totals */}
        <div className="border-t border-zinc-200 pt-3 space-y-2">
          <div className="flex justify-between text-zinc-600">
            <span>Subtotal</span>
            <span className="font-medium text-zinc-900">{formatCurrency(bill.subtotal)}</span>
          </div>
          <div className="flex justify-between text-zinc-600">
            <span>Applicable Taxes (GST 18%)</span>
            <span className="font-medium text-zinc-900">{formatCurrency(bill.taxAmount)}</span>
          </div>
          <div className="flex items-center justify-between border-t border-zinc-200 pt-3 text-base font-bold text-zinc-950">
            <span>Estimated Grand Total</span>
            <span className="text-lg text-amber-800">{formatCurrency(bill.grandTotal)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
