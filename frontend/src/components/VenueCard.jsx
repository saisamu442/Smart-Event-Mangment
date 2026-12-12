import { Link } from 'react-router-dom';
import { ArrowUpRight, CheckCircle2, MapPin, Sparkles, Star, Users, XCircle } from 'lucide-react';
import { formatCurrency } from '../utils/calculations';

export default function VenueCard({ venue, suitability = null, showAvailabilityBadge = false }) {
  return (
    <Link
      to={`/venues/${venue._id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:border-amber-300/70"
    >
      {/* Image */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-100">
        <img
          src={venue.images[0]}
          alt={venue.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/65 via-transparent to-transparent" />

        {/* Top Badges */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
          <span className="rounded-full bg-white/95 backdrop-blur-xs px-3 py-1 text-xs font-semibold text-zinc-900 shadow-xs">
            {venue.type}
          </span>

          {suitability && suitability.score > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-1 text-xs font-bold text-zinc-950 shadow-xs">
              <Sparkles className="h-3 w-3" />
              {suitability.score}% Match
            </span>
          )}
        </div>

        {/* Bottom Overlay Info */}
        <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between text-white">
          <div className="flex items-center gap-1.5 text-xs font-medium bg-zinc-950/50 backdrop-blur-xs px-2.5 py-1 rounded-full">
            <MapPin className="h-3.5 w-3.5 text-amber-400" />
            {venue.location}
          </div>
          <div className="flex items-center gap-1 rounded-full bg-zinc-950/60 backdrop-blur-xs px-2.5 py-1 text-xs font-semibold">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            <span>{venue.rating}</span>
            <span className="text-zinc-300 font-normal">({venue.reviewCount})</span>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-lg font-semibold text-zinc-950 group-hover:text-amber-800 transition-colors line-clamp-1">
            {venue.name}
          </h3>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-amber-700" />
        </div>

        <p className="mt-1.5 text-xs leading-relaxed text-zinc-500 line-clamp-2">
          {venue.description}
        </p>

        {/* Availability pill when date/slot filter active */}
        {showAvailabilityBadge && suitability && (
          <div className="mt-3">
            {suitability.isAvailable ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Available for selected slot
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-xs font-medium text-rose-700">
                <XCircle className="h-3.5 w-3.5" />
                Booked for selected slot
              </span>
            )}
          </div>
        )}

        {/* Facilities */}
        <div className="mt-3.5 flex flex-wrap gap-1.5">
          {venue.facilities.slice(0, 3).map((facility) => (
            <span
              key={facility}
              className="rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600"
            >
              {facility}
            </span>
          ))}
          {venue.facilities.length > 3 && (
            <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-500">
              +{venue.facilities.length - 3} more
            </span>
          )}
        </div>

        {/* Footer */}
        <div className="mt-auto pt-4 border-t border-zinc-100 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-600">
            <Users className="h-3.5 w-3.5 text-zinc-400" />
            <span>
              {venue.minCapacity} – {venue.maxCapacity} guests
            </span>
          </div>
          <div className="text-right">
            <span className="text-[11px] text-zinc-400 block leading-none">Starting from</span>
            <span className="text-base font-bold text-zinc-950">
              {formatCurrency(venue.basePrice)}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
