import app from "./api/index.js";
import http from "http";
const server=http.createServer(app);
server.listen(3000,()=>console.log("Tarunotsav API listening on http://localhost:3000"));
