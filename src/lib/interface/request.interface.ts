import {IUserPayload} from "./userPayload.interface";

declare module 'express-serve-static-core' {
    // reopen
    interface Request {
        user?: IUserPayload;
    }
}