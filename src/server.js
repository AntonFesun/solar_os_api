import app from "./app.js";
import {connectMongoDB} from "./db/connectToMongoDB.js";
import "dotenv/config";
import { config } from "./config.js";

await connectMongoDB();

app.listen(config.port, () => {
  console.log(`Server is running on a port: ${config.port}`);
});
