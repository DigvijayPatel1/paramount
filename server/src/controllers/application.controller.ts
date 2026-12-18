import { ApplicationService } from '../services/application.service';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { idParamSchema } from '../validators/common.validator';

export const ApplicationController = {
  apply: asyncHandler(async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    if (!req.file) throw new AppError('Resume file is required (field name: "resume")', 400);

    const application = await ApplicationService.apply(req.user!.id, id, {
      buffer: req.file.buffer,
      size: req.file.size,
    });

    res.status(201).json({ success: true, application });
  }),
};