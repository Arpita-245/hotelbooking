import { Router } from 'express';
import { requireAdmin } from '../../middleware/auth';
import { asyncHandler, validateBody } from '../../middleware/validate';
import * as roomsController from './rooms.controller';
import { createRoomSchema, updateRoomSchema } from './rooms.schema';

export const roomsRouter = Router();

roomsRouter.get('/', asyncHandler(roomsController.listRooms));
roomsRouter.get('/:id', asyncHandler(roomsController.getRoomDetail));
roomsRouter.post('/', requireAdmin, validateBody(createRoomSchema), asyncHandler(roomsController.createRoom));
roomsRouter.patch('/:id', requireAdmin, validateBody(updateRoomSchema), asyncHandler(roomsController.updateRoom));
roomsRouter.delete('/:id', requireAdmin, asyncHandler(roomsController.deleteRoom));
