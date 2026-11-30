import {Schema} from "mongoose";

export const PhaseSchema = new Schema({
  phase: {
    type: String,
    enum: ["L1", "l2", "l3"],
    required: true,
  },
  voltage: {
    type: Number,
  },
  current: {
    type: Number,
  },
  activePower: {
    type: Number,
  },
  powerFactor: {
    type: Number,
    min: 0,
    max: 1,
  },
}, {
  _id: false,
});
