import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { ROOM_TYPES, SEED_IMAGE_OPTIONS } from '../lib/format';
import type { Room, RoomType, UpsertRoomPayload } from '../types/api';
import { ErrorBanner } from './ErrorBanner';
import { RoomImage } from './RoomImage';
import { useSmoothScroll } from './SmoothScroll';

interface RoomFormModalProps {
  open: boolean;
  editingRoom: Room | null;
  submitting: boolean;
  error: string | null;
  onSubmit: (payload: UpsertRoomPayload) => Promise<void>;
  onClose: () => void;
}

export function RoomFormModal({
  open,
  editingRoom,
  submitting,
  error,
  onSubmit,
  onClose,
}: RoomFormModalProps) {
  const [name, setName] = useState('');
  const [roomType, setRoomType] = useState<RoomType>('Deluxe');
  const [pricePerNight, setPricePerNight] = useState('220');
  const [maxGuests, setMaxGuests] = useState('2');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState(
    SEED_IMAGE_OPTIONS[4]?.value ?? '/images/room-deluxe-terrace.png',
  );
  const [amenitiesText, setAmenitiesText] = useState('King Bed, Wi-Fi, Marble Bath');
  const [isAvailable, setIsAvailable] = useState(true);
  const [localError, setLocalError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const submittingRef = useRef(submitting);
  const { pause, resume } = useSmoothScroll();

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    submittingRef.current = submitting;
  }, [submitting]);

  useEffect(() => {
    if (!open) return;
    setLocalError(null);
    if (editingRoom) {
      setName(editingRoom.name);
      setRoomType(editingRoom.roomType);
      setPricePerNight(String(editingRoom.pricePerNight));
      setMaxGuests(String(editingRoom.maxGuests));
      setDescription(editingRoom.description);
      setImageUrl(editingRoom.imageUrl);
      setAmenitiesText(editingRoom.amenities.join(', '));
      setIsAvailable(editingRoom.isAvailable);
    } else {
      setName('');
      setRoomType('Deluxe');
      setPricePerNight('249');
      setMaxGuests('2');
      setDescription('');
      setImageUrl('/images/room-deluxe-terrace.png');
      setAmenitiesText('King Bed, High-Speed Wi-Fi, Rain Shower, Espresso Bar');
      setIsAvailable(true);
    }
  }, [open, editingRoom]);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    pause();

    requestAnimationFrame(() => {
      closeBtnRef.current?.focus({ preventScroll: true });
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submittingRef.current) {
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!first || !last) return;

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
      resume();
      previouslyFocused?.focus({ preventScroll: true });
    };
  }, [open, pause, resume]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const parsedPrice = Number(pricePerNight);
    const parsedGuests = Number(maxGuests);

    if (name.trim().length < 2) {
      setLocalError('Room name must be at least 2 characters.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setLocalError('Nightly rate must be a positive number.');
      return;
    }
    if (!Number.isInteger(parsedGuests) || parsedGuests < 1 || parsedGuests > 12) {
      setLocalError('Max guests must be a whole number between 1 and 12.');
      return;
    }
    if (description.trim().length < 10) {
      setLocalError('Description must be at least 10 characters.');
      return;
    }
    const trimmedImageUrl = imageUrl.trim();
    if (
      !trimmedImageUrl ||
      trimmedImageUrl.length > 500 ||
      /[\u0000-\u001F\u007F\\]/.test(trimmedImageUrl) ||
      !((trimmedImageUrl.startsWith('/') && !trimmedImageUrl.startsWith('//')) || /^https?:\/\//i.test(trimmedImageUrl))
    ) {
      setLocalError(
        'Image URL must be a relative path starting with / or an http(s) URL without backslashes or control characters.',
      );
      return;
    }

    const amenities = amenitiesText
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    await onSubmit({
      name: name.trim(),
      roomType,
      pricePerNight: Math.round(parsedPrice * 100) / 100,
      maxGuests: parsedGuests,
      description: description.trim(),
      imageUrl: imageUrl.trim(),
      amenities,
      isAvailable,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-form-modal-title"
    >
      <div
        data-lenis-prevent
        className="absolute inset-0 bg-ocean-deep/60 backdrop-blur-[2px] animate-fade-only"
        onClick={() => {
          if (!submitting) onClose();
        }}
        aria-hidden="true"
      />
      <div
        ref={dialogRef}
        data-lenis-prevent
        className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[22px] border border-limestone bg-chalk p-6 shadow-floating sm:p-9 animate-fade-in"
      >
        <button
          ref={closeBtnRef}
          type="button"
          onClick={onClose}
          disabled={submitting}
          aria-label="Close room editor"
          className="absolute right-4 top-4 rounded-lg p-2 text-slateink hover:bg-sand/70 hover:text-ocean disabled:cursor-not-allowed disabled:opacity-50"
        >
          <X className="h-4 w-4" />
        </button>

        <p className="editorial-eyebrow">Room Inventory</p>
        <h2 id="room-form-modal-title" className="mt-1.5 font-serif text-3xl text-ocean">
          {editingRoom ? `Edit ${editingRoom.name}` : 'Create New Residence'}
        </h2>

        {(localError || error) && (
          <ErrorBanner
            className="mt-5"
            title="Could not save room"
            message={localError ?? error ?? ''}
          />
        )}

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-6 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="room-name" className="editorial-label">
                Room Name *
              </label>
              <input
                id="room-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Atelier Courtyard Suite"
                className="editorial-input"
              />
            </div>

            <div>
              <label htmlFor="room-type" className="editorial-label">
                Room Type *
              </label>
              <select
                id="room-type"
                value={roomType}
                onChange={(e) => setRoomType(e.target.value as RoomType)}
                className="editorial-input"
              >
                {ROOM_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="room-price" className="editorial-label">
                  Price / Night *
                </label>
                <input
                  id="room-price"
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  value={pricePerNight}
                  onChange={(e) => setPricePerNight(e.target.value)}
                  className="editorial-input tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="room-guests" className="editorial-label">
                  Max Guests *
                </label>
                <input
                  id="room-guests"
                  type="number"
                  min="1"
                  max="12"
                  step="1"
                  required
                  value={maxGuests}
                  onChange={(e) => setMaxGuests(e.target.value)}
                  className="editorial-input tabular-nums"
                />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="room-description" className="editorial-label">
              Description *
            </label>
            <textarea
              id="room-description"
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe architecture, view, linens, and light..."
              className="editorial-input"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-end">
            <div className="space-y-3 sm:col-span-8">
              <div>
                <label htmlFor="room-image-preset" className="editorial-label">
                  Image Preset
                </label>
                <select
                  id="room-image-preset"
                  value={SEED_IMAGE_OPTIONS.some((o) => o.value === imageUrl) ? imageUrl : ''}
                  onChange={(e) => {
                    if (e.target.value) setImageUrl(e.target.value);
                  }}
                  className="editorial-input"
                >
                  <option value="">Custom path</option>
                  {SEED_IMAGE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="room-image-url" className="editorial-label">
                  Image Path *
                </label>
                <input
                  id="room-image-url"
                  type="text"
                  required
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="/images/room-deluxe-terrace.png"
                  className="editorial-input font-mono text-xs"
                />
              </div>
            </div>
            <div className="sm:col-span-4">
              <RoomImage
                src={imageUrl}
                alt="Room preview"
                aspectClassName="aspect-[16/10]"
                className="border border-limestone"
              />
            </div>
          </div>

          <div>
            <label htmlFor="room-amenities" className="editorial-label">
              Amenities (comma-separated)
            </label>
            <input
              id="room-amenities"
              type="text"
              value={amenitiesText}
              onChange={(e) => setAmenitiesText(e.target.value)}
              placeholder="King Bed, Balcony, Espresso Bar, Soaking Tub"
              className="editorial-input"
            />
          </div>

          <label className="flex items-center gap-3 text-sm text-ocean">
            <input
              type="checkbox"
              checked={isAvailable}
              onChange={(e) => setIsAvailable(e.target.checked)}
              className="h-4 w-4 accent-ocean"
            />
            <span>Open for new guest reservations</span>
          </label>

          <div className="flex flex-col-reverse gap-3 border-t border-limestone pt-5 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Saving...' : editingRoom ? 'Save Changes' : 'Create Residence'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
