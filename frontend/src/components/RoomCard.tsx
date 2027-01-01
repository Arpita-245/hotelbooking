import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles, Users } from 'lucide-react';
import { formatCurrency, pluralize } from '../lib/format';
import type { Room } from '../types/api';
import { RoomImage } from './RoomImage';

interface RoomCardProps {
  room: Room;
  checkIn?: string;
  checkOut?: string;
  guests?: string;
  variant?: 'gallery' | 'spread';
  reverse?: boolean;
  index?: number;
  imageAspectClassName?: string;
}

export function RoomCard({
  room,
  checkIn,
  checkOut,
  guests,
  variant = 'gallery',
  reverse = false,
  index,
  imageAspectClassName = 'aspect-[16/10]',
}: RoomCardProps) {
  const query = new URLSearchParams();
  if (checkIn) query.set('checkIn', checkIn);
  if (checkOut) query.set('checkOut', checkOut);
  if (guests) query.set('guests', guests);
  const qs = query.toString();

  const detailUrl = qs ? `/rooms/${room.id}?${qs}` : `/rooms/${room.id}`;
  const bookParams = new URLSearchParams(query);
  bookParams.set('roomId', String(room.id));
  const bookUrl = `/book?${bookParams.toString()}`;
  const displayIndex = index !== undefined ? String(index + 1).padStart(2, '0') : null;

  if (variant === 'spread') {
    return (
      <article className="group grid grid-cols-1 overflow-hidden rounded-[22px] border border-limestone bg-chalk shadow-card transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card-hover lg:grid-cols-12">
        <div
          className={`relative overflow-hidden bg-ocean lg:col-span-7 ${
            reverse ? 'lg:order-2' : 'lg:order-1'
          }`}
        >
          <Link
            to={detailUrl}
            className="block h-full overflow-hidden"
            aria-label={`Explore ${room.name}`}
          >
            <RoomImage
              src={room.imageUrl}
              alt={`${room.name}, ${room.roomType} residence at Aurelia Grand Hotel`}
              aspectClassName="aspect-[16/10] lg:h-full lg:aspect-auto lg:min-h-[340px]"
              eager={index !== undefined && index < 2}
              highPriority={index === 0}
              pictureClassName="transition-transform duration-700 ease-out group-hover:scale-[1.04]"
            />
          </Link>
          <div className="pointer-events-none absolute left-4 top-4 flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-ocean/85 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
              {displayIndex ? `${displayIndex} · ` : ''}
              {room.roomType}
            </span>
          </div>
        </div>

        <div
          className={`flex flex-col justify-between p-6 sm:p-8 lg:col-span-5 ${
            reverse ? 'lg:order-1' : 'lg:order-2'
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-soft px-3 py-1 text-xs font-semibold text-teal-text">
                <Sparkles className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                {room.roomType} Collection
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slateink tabular-nums">
                <Users className="h-3.5 w-3.5 text-teal" strokeWidth={1.7} aria-hidden="true" />
                Up to {pluralize(room.maxGuests, 'guest')}
              </span>
            </div>

            <h3 className="mt-4 font-serif text-3xl leading-[1.08] text-ocean sm:text-4xl">
              <Link to={detailUrl} className="transition-colors hover:text-teal">
                {room.name}
              </Link>
            </h3>

            <p className="mt-3 text-sm leading-relaxed text-slateink">{room.description}</p>

            {room.amenities.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2">
                {room.amenities.slice(0, 4).map((amenity) => (
                  <span
                    key={amenity}
                    className="rounded-lg bg-mist px-2.5 py-1 text-xs font-medium text-ocean/85"
                  >
                    {amenity}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="mt-7 flex flex-wrap items-end justify-between gap-4 border-t border-limestone pt-5">
            <div>
              <p className="font-serif text-3xl text-ocean lining-nums tabular-nums">
                {formatCurrency(room.pricePerNight)}
              </p>
              <p className="text-xs font-medium text-slateink">per night</p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link to={detailUrl} className="btn-secondary px-4 py-2.5 text-xs">
                Details
              </Link>
              <Link to={bookUrl} className="btn-primary px-5 py-2.5 text-xs">
                Book Now
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[20px] border border-limestone bg-chalk shadow-card transition-all duration-300 hover:-translate-y-1 hover:shadow-card-hover">
      <div className="relative overflow-hidden bg-ocean">
        <Link
          to={detailUrl}
          className="block overflow-hidden"
          aria-label={`Explore ${room.name}`}
        >
          <RoomImage
            src={room.imageUrl}
            alt={`${room.name}, ${room.roomType} room at Aurelia Grand Hotel`}
            aspectClassName={imageAspectClassName}
            pictureClassName="transition-transform duration-700 ease-out group-hover:scale-[1.05]"
          />
        </Link>
        <div className="pointer-events-none absolute inset-x-3.5 top-3.5 flex items-center justify-between gap-2">
          <span className="rounded-full bg-ocean/80 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
            {room.roomType}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-medium text-ocean shadow-sm tabular-nums">
            <Users className="h-3 w-3 text-teal" strokeWidth={1.8} aria-hidden="true" />
            {room.maxGuests}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <h3 className="font-serif text-[26px] leading-[1.12] text-ocean">
          <Link to={detailUrl} className="transition-colors hover:text-teal">
            {room.name}
          </Link>
        </h3>

        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slateink">
          {room.description}
        </p>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-limestone pt-4">
          <div className="flex items-baseline gap-1">
            <span className="font-serif text-2xl font-medium text-ocean lining-nums tabular-nums">
              {formatCurrency(room.pricePerNight)}
            </span>
            <span className="text-xs text-slateink">/ night</span>
          </div>

          <Link
            to={detailUrl}
            className="group/link inline-flex items-center gap-1.5 rounded-lg bg-teal-soft px-3.5 py-2 text-xs font-semibold text-teal-text transition-colors hover:bg-teal hover:text-white"
          >
            View room
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform duration-200 group-hover/link:translate-x-0.5"
              strokeWidth={1.8}
              aria-hidden="true"
            />
          </Link>
        </div>
      </div>
    </article>
  );
}
