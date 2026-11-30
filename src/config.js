import "dotenv/config";

const mongodbUri = process.env.MONGODB_URL;
if(!mongodbUri?.trim()) {
  throw new Error("MONGODB_URI is required");
}

const port = Number(process.env.PORT || 3030);

if(!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

export const config = {
  port,
  mongodbUri,
  corsOrigin: process.env.FRONTEND_DOMAIN ?? "http://localhost:4200"
}
