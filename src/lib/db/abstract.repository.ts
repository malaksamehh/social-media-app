import {IUser} from "../../app/user/interface/user.interface";
import {User} from "../../app/user/model/user.model";
import {Model, QueryFilter, QueryOptions, Types} from 'mongoose';



export abstract class AbstractRepository<T> {

    constructor(private readonly model:Model<T>){

    }
    async create(data:T) {
            return this.model.create(data);
        };
        async update (filter: QueryFilter<T>, newData:Partial<T>,options:QueryOptions<T>){
            return this.model.findOneAndUpdate(filter, newData, {returnDocument:'after'});
        }  
        async delete (filter:QueryFilter<T>){
            return this.model.deleteOne(filter);
        }
        async getOne (filter:QueryFilter<T>){
            return this.model.findOne(filter);
        }
    }
