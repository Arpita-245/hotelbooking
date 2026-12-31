import { Router } from 'express';
import { requireAdmin } from '../../middleware/auth';
import { asyncHandler, parseOrThrow, validateBody } from '../../middleware/validate';
import { createRoomSchema, listRoomsQuerySchema, updateRoomSchema } from './rooms.schema';
import * as roomsService from './rooms.service';

export const roomsRouter = Router();

roomsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const query = parseOrThrow(listRoomsQuerySchema, req.query);
    const isAdmin = req.user?.role === 'admin';
    const rooms = await roomsService.listRooms(query, isAdmin);
    res.status(200).json({
      data: rooms,
      meta: { count: rooms.length },
    });
  }),
);

roomsRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const roomId = roomsService.parseRoomId(req.params.id ?? '');
    const room = await roomsService.getRoomDetail(roomId);
    res.status(200).json({ data: room });
  }),
);

roomsRouter.post(
  '/',
  requireAdmin,
  validateBody(createRoomSchema),
  asyncHandler(async (req, res) => {
    const room = await roomsService.createRoom(req.body);
    res.status(201).json({ data: room });
  }),
);

roomsRouter.patch(
  '/:id',
  requireAdmin,
  validateBody(updateRoomSchema),
  asyncHandler(async (req, res) => {
    const roomId = roomsService.parseRoomId(req.params.id ?? '');
    const room = await roomsService.updateRoom(roomId, req.body);
    res.status(200).json({ data: room });
  }),
);

roomsRouter.delete(
  '/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const roomId = roomsService.parseRoomId(req.params.id ?? '');
    const result = await roomsService.deleteRoom(roomId);
    res.status(200).json({ data: result });
  }),
);
