import {model, Schema} from "mongoose";
import {alertToJSONOptions} from "../utils/toJSON.js";

const AlertSchema = new Schema({
  siteId: {
    type: String,
    ref: "Site",
    required: true,
  },
  severity: {
    type: String,
    enum: ["info", "warning", "critical"],
    required: true,
  },
  type: {
    type: String,
    enum: [
      "high_consumption",
      "phase_overload",
      "voltage_anomaly",
      "low_battery",
      "inverter_offline",
      "sensor_disconnected",
      "grid_loss",
      ],
    required: true,
  },
  message: {
    type: String,
    required: true,
  },
  deviceId: {
    type: String,
    default: null,
  },
  raisedAt: {
    type: Date,
    required: true,
  },
  resolvedAt: {
    type: Date,
    default: null,
  },
  status: {
    type: String,
    enum: ["open", "acknowledged", "resolved"],
    required: true,
  },
}, {
  timestamps: true,
  versionKey: false,
  toJSON: alertToJSONOptions,
});

AlertSchema.index({ siteId: 1, status: 1, raisedAt: -1 });
AlertSchema.index(
  { siteId: 1, type: 1 },
  { unique: true,
    partialFilterExpression: { status: 'open', deviceId: null },
  }
);

export const AlertModel = model("AlertSchema", AlertSchema, "alerts");
