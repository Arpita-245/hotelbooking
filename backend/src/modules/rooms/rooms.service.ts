import { mapBookedRangeRow, mapRoomRow } from '../../db/mappers';
import { getPgErrorCode } from '../../middleware/errorHandler';
import type { AuthUser, Room, RoomDetail } from '../../types/api';
import { HttpError } from '../../utils/httpError';
import { MAX_PG_INT } from '../../utils/sql';
import { recordAuditLog } from '../audit/audit.service';
import { emitAdminAuditChanged, emitRoomsChanged } from '../events/events.hub';
import * as roomsRepo from './rooms.repo';
import type { CreateRoomInput, ListRoomsQuery, UpdateRoomInput } from './rooms.schema';

export function parseRoomId(rawId: string): number {
  if (!/^\d+$/.test(rawId)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Room ID must be a positive integer.');
  }
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0 || id > MAX_PG_INT) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Room ID must be a positive integer.');
  }
  return id;
}

export async function listRooms(query: ListRoomsQuery, isAdmin: boolean): Promise<Room[]> {
  const allowUnavailable = isAdmin && query.includeUnavailable === 'true';
  const rows = await roomsRepo.findRooms(query, allowUnavailable);
  return rows.map(mapRoomRow);
}

export async function getRoomDetail(roomId: number): Promise<RoomDetail> {
  const row = await roomsRepo.findRoomById(roomId);
  if (!row) {
    throw new HttpError(404, 'NOT_FOUND', 'Room not found.');
  }
  const bookedRangeRows = await roomsRepo.findUpcomingBookedRanges(roomId);
  return {
    ...mapRoomRow(row),
    bookedRanges: bookedRangeRows.map(mapBookedRangeRow),
  };
}

export async function createRoom(
  input: CreateRoomInput,
  actor?: AuthUser,
  requestId?: string,
): Promise<Room> {
  const row = await roomsRepo.createRoom(input);
  const room = mapRoomRow(row);
  await recordAuditLog({
    requestId,
    actorUserId: actor?.id ?? null,
    actorRole: actor?.role ?? null,
    action: 'room.created',
    entityType: 'room',
    entityId: room.id,
    metadata: { name: room.name, roomType: room.roomType, pricePerNight: room.pricePerNight },
  });
  emitRoomsChanged(room.id);
  emitAdminAuditChanged();
  return room;
}

export async function updateRoom(
  roomId: number,
  input: UpdateRoomInput,
  actor?: AuthUser,
  requestId?: string,
): Promise<Room> {
  const row = await roomsRepo.updateRoom(roomId, input);
  if (!row) {
    throw new HttpError(404, 'NOT_FOUND', 'Room not found.');
  }
  const room = mapRoomRow(row);
  await recordAuditLog({
    requestId,
    actorUserId: actor?.id ?? null,
    actorRole: actor?.role ?? null,
    action: 'room.updated',
    entityType: 'room',
    entityId: room.id,
    metadata: { fields: Object.keys(input), pricePerNight: room.pricePerNight, isAvailable: room.isAvailable },
  });
  emitRoomsChanged(room.id);
  emitAdminAuditChanged();
  return room;
}

export async function deleteRoom(
  roomId: number,
  actor?: AuthUser,
  requestId?: string,
): Promise<{ deleted: true; id: number }> {
  try {
    const deleted = await roomsRepo.deleteRoomById(roomId);
    if (!deleted) {
      throw new HttpError(404, 'NOT_FOUND', 'Room not found.');
    }
    await recordAuditLog({
      requestId,
      actorUserId: actor?.id ?? null,
      actorRole: actor?.role ?? null,
      action: 'room.deleted',
      entityType: 'room',
      entityId: roomId,
      metadata: {},
    });
    emitRoomsChanged(roomId);
    emitAdminAuditChanged();
    return { deleted: true, id: roomId };
  } catch (err) {
    if (getPgErrorCode(err) === '23503') {
      throw new HttpError(
        409,
        'ROOM_HAS_BOOKINGS',
        'Cannot delete a room that has existing bookings. Mark it unavailable instead.',
      );
    }
    throw err;
  }
}
