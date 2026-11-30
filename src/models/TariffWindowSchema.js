import mongoose from "mongoose";
import {MONEY_AMOUNT_REGEX, TIME_HOUR_REGEX} from "../utils/timeAndCurrencyValidation.js";


export const TariffWindowSchema = new mongoose.Schema({
  startLocal: {
    type: String,
    required: true,
    match: TIME_HOUR_REGEX,
  },
  importPerKwh: {
    type: String,
    required: true,
    match: MONEY_AMOUNT_REGEX,
  },
  exportPerKwh: {
    type: String,
    required: true,
    match: MONEY_AMOUNT_REGEX,
  },
},
{ _id: false }
);

