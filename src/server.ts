import { createApp } from "./app";
import http from 'node:http';
import mongoose from "mongoose";

const app = createApp();
const server = http.createServer(app);
server.listen(3000, () => console.log(`Server started on port`));

async function shutdown(){
    server.close(async() =>
     {await mongoose.disconnect();
     process.exit(0);
    });
};
process.on('SIGINT',shutdown) //انا اللي بقفل الapp 
process.on('SIGTERM',shutdown); //ال app بيتقفل غصب عني

