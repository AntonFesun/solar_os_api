import {model, Schema} from "mongoose";
import {toJSONOptions} from "../utils/toJSON.js";
import {PhaseSchema} from "./PhaseSchema.js";
import {phaseValidators} from "../utils/phaseValidators.js";

const PhaseSampleSchema = new Schema({
  siteId: {
    type: String,
    ref: "Site",
    required: true,
  },
  ts: {
    type: Date,
    required: true,
  },
  phases: {
    type: [PhaseSchema],
    validate: phaseValidators,
  },
}, {
  timestamps: true,
  versionKey: false,
  toJSON: toJSONOptions,
});


PhaseSampleSchema.index(
  { siteId: 1, ts: -1 },
  { unique: true },
);

export const PhaseSampleModel = model("PhaseSample", PhaseSampleSchema, "phase_samples");

