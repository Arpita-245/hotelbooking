import { parseOrThrow, type AsyncRequestHandler } from '../../middleware/validate';
import { listRoomsQuerySchema } from './rooms.schema';
import * as roomsService from './rooms.service';

export const listRooms: AsyncRequestHandler = async (req, res) => {
  const query = parseOrThrow(listRoomsQuerySchema, req.query);
  const isAdmin = req.user?.role === 'admin';
  const rooms = await roomsService.listRooms(query, isAdmin);
  res.status(200).json({
    data: rooms,
    meta: { count: rooms.length },
  });
};

export const getRoomDetail: AsyncRequestHandler = async (req, res) => {
  const roomId = roomsService.parseRoomId(req.params.id ?? '');
  const room = await roomsService.getRoomDetail(roomId);
  res.status(200).json({ data: room });
};

export const createRoom: AsyncRequestHandler = async (req, res) => {
  const room = await roomsService.createRoom(req.body, req.user, req.requestId);
  res.status(201).json({ data: room });
};

export const updateRoom: AsyncRequestHandler = async (req, res) => {
  const roomId = roomsService.parseRoomId(req.params.id ?? '');
  const room = await roomsService.updateRoom(roomId, req.body, req.user, req.requestId);
  res.status(200).json({ data: room });
};

export const deleteRoom: AsyncRequestHandler = async (req, res) => {
  const roomId = roomsService.parseRoomId(req.params.id ?? '');
  const result = await roomsService.deleteRoom(roomId, req.user, req.requestId);
  res.status(200).json({ data: result });
};
