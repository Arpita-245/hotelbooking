import { Link } from 'react-router-dom';
import { ArrowUpRight, Users } from 'lucide-react';
import { formatCurrency, pluralize } from '../lib/format';
import type { Room } from '../types/api';
import { RoomImage } from './RoomImage';

interface RoomCardProps {
  room: Room;
  checkIn?: string;
  checkOut?: string;
  guests?: string;
}

export function RoomCard({ room, checkIn, checkOut, guests }: RoomCardProps) {
  const query = new URLSearchParams();
  if (checkIn) query.set('checkIn', checkIn);
  if (checkOut) query.set('checkOut', checkOut);
  if (guests) query.set('guests', guests);
  const qs = query.toString();

  const detailUrl = qs ? `/rooms/${room.id}?${qs}` : `/rooms/${room.id}`;
  const bookParams = new URLSearchParams(query);
  bookParams.set('roomId', String(room.id));
  const bookUrl = `/book?${bookParams.toString()}`;

  return (
    <article className="group flex h-full flex-col border border-stoneborder bg-white transition-all duration-300 hover:border-brass/50 hover:shadow-editorial">
      <Link
        to={detailUrl}
        className="block overflow-hidden focus-visible:outline-brass"
        aria-label={`View details for ${room.name}`}
      >
        <RoomImage
          src={room.imageUrl}
          alt={`${room.name} — ${room.roomType} room at Aurelia Grand Hotel`}
          aspectClassName="aspect-[16/10]"
          className="transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
      </Link>

      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-center justify-between gap-3">
          <span className="editorial-eyebrow">{room.roomType}</span>
          <span className="inline-flex items-center gap-1.5 text-xs text-mutedstone tabular-nums">
            <Users className="h-3.5 w-3.5 text-brass" strokeWidth={1.6} />
            Up to {pluralize(room.maxGuests, 'guest')}
          </span>
        </div>

        <h3 className="mt-2.5 font-serif text-[22px] leading-snug text-espresso">
          <Link to={detailUrl} className="transition-colors hover:text-brass-text">
            {room.name}
          </Link>
        </h3>

        <p className="mt-2.5 line-clamp-2 flex-1 text-sm leading-relaxed text-mutedstone">
          {room.description}
        </p>

        {room.amenities.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {room.amenities.slice(0, 3).map((amenity) => (
              <span
                key={amenity}
                className="rounded-sm bg-alabaster px-2.5 py-1 text-[11px] text-mutedstone border border-stoneborder/80"
              >
                {amenity}
              </span>
            ))}
            {room.amenities.length > 3 && (
              <span className="rounded-sm px-1.5 py-1 text-[11px] text-mutedstone">
                +{room.amenities.length - 3} more
              </span>
            )}
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-end justify-between gap-3 border-t border-stoneborder pt-5">
          <div>
            <p className="font-serif text-2xl text-espresso tabular-nums">
              {formatCurrency(room.pricePerNight)}
            </p>
            <p className="text-[11px] uppercase tracking-[0.14em] text-mutedstone">
              per night
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to={detailUrl}
              className="inline-flex items-center gap-1 rounded-sm border border-stoneborder px-3 py-2 text-[11px] font-medium uppercase tracking-[0.12em] text-espresso transition-colors hover:border-espresso"
            >
              Details
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to={bookUrl}
              className="inline-flex items-center justify-center rounded-sm bg-espresso px-4 py-2 text-[11px] font-medium uppercase tracking-[0.14em] text-alabaster transition-colors hover:bg-stone-800"
            >
              Book Now
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
