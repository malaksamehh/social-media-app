export class AppError extends Error {
 

  constructor(message:string, public statusCode:number, public isOperational:boolean =true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    this.name = "AppError";
    Error.captureStackTrace(this, this.constructor);
  }
}