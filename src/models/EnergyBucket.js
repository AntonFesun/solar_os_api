import {model, Schema} from "mongoose";
import {toJSONOptions} from "../utils/toJSON.js";

const EnergyBucketSchema = new Schema({
  siteId: {
    type: String,
    ref: "Site",
    required: true,
  },
  grain: {
    type: String,
    enum: ["hour", "day", "week", "month", "year"],
    required: true,
  },
  start: {
    type: Date,
    required: true,
  },
  consumption: {
    type: Number,
    min: 0,
    default: 0,
  },
  solar: {
    type: Number,
    min: 0,
    default: 0,
  },
  gridImport: {
    type: Number,
    min: 0,
    default: 0,
  },
  gridExport: {
    type: Number,
    min: 0,
    default: 0,
  },
  batteryIn: {
    type: Number,
    min: 0,
    default: 0,
  },
  batteryOut: {
    type: Number,
    min: 0,
    default: 0,
  },
  generator: {
    type: Number,
    min: 0,
    default: 0,
  },
}, {
  timestamps: true,
  versionKey: false,
  toJSON: toJSONOptions,
});

EnergyBucketSchema.index(
  { siteId: 1, grain: 1, start: 1},
  { unique: true },
  );

export const EnergyBucketModel = model("EnergyBucket", EnergyBucketSchema, "energy_buckets");
