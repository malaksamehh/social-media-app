import { NextFunction, Request, Response } from "express"
import authService from "../service/auth.service"



class AuthController {
    constructor(){

    }
}

 register = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const user = await this.authService.register(req.body);
            res.status(201).json({message: 'User created successfully', success: true, data: user});
        } catch (error) {
            next(error);
        }
    }
}