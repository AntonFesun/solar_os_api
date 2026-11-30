import {model, Schema} from "mongoose";
import {toJSONOptions} from "../utils/toJSON.js";


const PowerSampleSchema = new Schema({
  siteId: {
    type: String,
    ref: "Site",
    required: true,
  },
  ts: {
    type: Date,
    required: true,
  },
  consumptionW: {
    type: Number,
    default: null,
    min: 0,
  },
  solarW: {
    type: Number,
    default: null,
    min: 0,
  },
  generatorW: {
    type: Number,
    default: null,
    min: 0,
  },
  gridW: {
    type: Number,
    default: null,
  },
  batteryW: {
    type: Number,
    default: null,
  },
  batterySoc: {
    type: Number,
    default: null,
    min: 0,
    max: 100,
  },
  tempC: {
    type: Number,
    default: null,
  },
  health: {
    type: Number,
    default: null,
    min: 0,
    max: 100,
  },
  status: {
    type: String,
    enum: ["ok", "offline", "error"],
    default: "ok",
  },
  source: {
    type: String,
  },
}, {
  timestamps: true,
  versionKey: false,
  toJSON: toJSONOptions,
});

PowerSampleSchema.index(
  {siteId: 1, ts: -1},
  {unique: true},
);

export const PowerSampleModel = model("PowerSample", PowerSampleSchema, "power_samples");
