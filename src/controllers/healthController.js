import mongoose from "mongoose";

export const healthController = async (req, res) => {
  try {
    await mongoose.connection.db.admin().ping();

    return res.status(200).json({
      status: "ok",
      mongo: "ok",
    });
  } catch (err) {
    req.log?.error({ err }, "MongoDB health check failed");

    return res.status(503).json({
      status: "error",
      mongo: "error",
    });
  }
}
