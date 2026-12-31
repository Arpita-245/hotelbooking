import { Link } from 'react-router-dom';
import { ArrowRight, Users } from 'lucide-react';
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
  const displayIndex =
    index !== undefined ? String(index + 1).padStart(2, '0') : null;

  if (variant === 'spread') {
    return (
      <article className="group grid grid-cols-1 gap-6 border-t border-limestone py-7 lg:grid-cols-12 lg:items-center lg:gap-8 lg:py-9 xl:gap-10">
        <div className={`lg:col-span-7 ${reverse ? 'lg:order-2' : 'lg:order-1'}`}>
          <Link
            to={detailUrl}
            className="block overflow-hidden"
            aria-label={`Explore ${room.name}`}
          >
            <RoomImage
              src={room.imageUrl}
              alt={`${room.name}, ${room.roomType} residence at Aurelia Grand Hotel`}
              aspectClassName="aspect-[16/10]"
              pictureClassName="transition-transform duration-700 ease-out group-hover:scale-[1.03]"
            />
          </Link>
        </div>

        <div className={`flex flex-col lg:col-span-5 ${reverse ? 'lg:order-1' : 'lg:order-2'}`}>
          <div className="flex items-center justify-between gap-4 border-b border-limestone/80 pb-2.5">
            <span className="editorial-eyebrow">
              {displayIndex ? `${displayIndex} / ` : ''}
              {room.roomType}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs text-slateink tabular-nums">
              <Users className="h-3.5 w-3.5 text-bronze" strokeWidth={1.5} />
              Up to {pluralize(room.maxGuests, 'guest')}
            </span>
          </div>

          <h3 className="mt-4 font-serif text-3xl leading-[1.06] text-ocean sm:text-4xl xl:text-[42px]">
            <Link to={detailUrl} className="transition-colors hover:text-terracotta-text">
              {room.name}
            </Link>
          </h3>

          <p className="mt-3 text-sm leading-[1.8] text-slateink">{room.description}</p>

          {room.amenities.length > 0 && (
            <p className="mt-4 text-[11px] uppercase tracking-[0.14em] text-slateink/90">
              {room.amenities.slice(0, 4).join('  ·  ')}
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-t border-limestone pt-5">
            <div>
              <p className="font-serif text-3xl text-ocean lining-nums tabular-nums">
                {formatCurrency(room.pricePerNight)}
              </p>
              <p className="text-[11px] uppercase tracking-[0.16em] text-slateink">Per night</p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to={detailUrl}
                className="group/link inline-flex items-center gap-2 border-b border-ocean/40 pb-1 text-[11px] font-medium uppercase tracking-[0.16em] text-ocean transition-colors hover:border-terracotta hover:text-terracotta-text"
              >
                Explore
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-300 group-hover/link:translate-x-0.5"
                  strokeWidth={1.5}
                />
              </Link>
              <Link to={bookUrl} className="btn-primary px-5 py-2.5">
                Book Now
              </Link>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group flex h-full flex-col border-b border-limestone pb-5">
      <Link
        to={detailUrl}
        className="block overflow-hidden"
        aria-label={`Explore ${room.name}`}
      >
        <RoomImage
          src={room.imageUrl}
          alt={`${room.name}, ${room.roomType} room at Aurelia Grand Hotel`}
          aspectClassName={imageAspectClassName}
          pictureClassName="transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
      </Link>

      <div className="flex flex-1 flex-col pt-4">
        <div className="flex items-center justify-between gap-3">
          <span className="editorial-eyebrow">
            {displayIndex ? `${displayIndex} / ` : ''}
            {room.roomType}
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs text-slateink tabular-nums">
            <Users className="h-3.5 w-3.5 text-bronze" strokeWidth={1.5} />
            {room.maxGuests} max
          </span>
        </div>

        <h3 className="mt-2 font-serif text-3xl leading-[1.08] text-ocean">
          <Link to={detailUrl} className="transition-colors hover:text-terracotta-text">
            {room.name}
          </Link>
        </h3>

        <p className="mt-2.5 line-clamp-2 flex-1 text-sm leading-relaxed text-slateink">
          {room.description}
        </p>

        <div className="mt-5 flex flex-wrap items-end justify-between gap-3 pt-3">
          <div className="flex items-baseline gap-1.5">
            <span className="font-serif text-2xl text-ocean lining-nums tabular-nums">
              {formatCurrency(room.pricePerNight)}
            </span>
            <span className="text-[11px] uppercase tracking-[0.14em] text-slateink">/ night</span>
          </div>

          <Link
            to={detailUrl}
            className="group/link inline-flex items-center gap-1.5 border-b border-ocean/40 pb-0.5 text-[11px] font-medium uppercase tracking-[0.16em] text-ocean transition-colors hover:border-terracotta hover:text-terracotta-text"
          >
            Explore Residence
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform duration-300 group-hover/link:translate-x-0.5"
              strokeWidth={1.5}
            />
          </Link>
        </div>
      </div>
    </article>
  );
}
