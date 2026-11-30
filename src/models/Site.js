import {model, models, Schema} from "mongoose";
import {isValidTimezone} from "../validations/sitesValidation.js";
import {toJSONOptions} from "../utils/toJSON.js";

const SiteSchema = new Schema({
  _id: {
    type: String,
    required: true,
  },
  timezone: {
    type: String,
    required: true,
    default: "UTC",
    validate: {
      validator: isValidTimezone,
      message: "Invalid IANA timezone",
    }
  },
},
  {
    timestamps: true,
    versionKey: false,
    toJSON: toJSONOptions,
  });

export const SiteModel = models.Site || model("Site", SiteSchema, "sites");

