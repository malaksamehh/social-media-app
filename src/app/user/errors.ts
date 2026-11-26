import {AppError} from "../../lib/error/error";

export const userNotExist =
    new AppError('User Not Exists.', 404);// 404
export const userAlreadyExist =
    new AppError('User Already Exists.', 409);// 409
export const userAlreadyVerified =
    new AppError('User Already Verified.', 400);// 400
export const userNotVerified =
    new AppError('user Not Verified', 403);// 403