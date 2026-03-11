import { createServer } from "node:http";
import { config } from "./config/index.js";
import app from "./app.js";
import { setupSocketServer } from "./socket/index.js";

const server = createServer(app);

setupSocketServer(server);

server.listen(config.port, () => {
  console.log(`Server running on http://localhost:${config.port}`);
});

export default server;
