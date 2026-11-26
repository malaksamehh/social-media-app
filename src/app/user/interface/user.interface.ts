import { Gender, Provider } from "../enum/enum"



//shape or contract user
export interface IUser {
    userName: string,
    email: string,
    password: string,
    provider: Provider,
    gender: Gender
}