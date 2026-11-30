import {model, models, Schema} from "mongoose";
import {TariffWindowSchema}from "./TariffWindowSchema.js"
import {required} from "joi";
import {CURRENCY_CODE_REGEX} from "../utils/timeAndCurrencyValidation.js";
import {toJSONOptions} from "../utils/toJSON.js";

const SiteSettingsSchema = new Schema({
  siteId: {
    type: String,
    ref: "Site",
    required: true,
  },
  name: {
    type: String,
    required: true,
  },
  phaseCount: {
    type: Number,
    enum: [1, 3],
    required: true,
  },
  limits: {
    gridImportW: {
      type: Number,
      min: 0,
      required: true,
    },
    gridExportW: {
      type: Number,
      min: 0,
      required: true,
    },
    voltageMinV: {
      type: Number,
      min: 0,
      required: true,
    },
    voltageMaxV: {
      type: Number,
      min: 0,
      required: true,
    },
    currentMaxA: {
      type: Number,
      min: 0,
      required: true,
    },
    phaseImbalanceMax: {
      type: Number,
      min: 0,
      max: 1,
      required: true,
    },
  },
  capacities: {
    pvW: {
      type: Number,
      min: 0,
      required: true,
    },
    batteryWh: {
      type: Number,
      min: 0,
      required: true,
    },
    batteryReserveSoc: {
      type: Number,
      min: 0,
      max: 100,
      required: true,
    },
  },
  tariffs: {
    currency: {
      type: String,
      required: true,
      match: CURRENCY_CODE_REGEX,
    },
    mode: {
      type: String,
      enum: ["flat", "dayNight"],
      required: true,
    },
    importPerKwh: {
      type: String,
      required: true,
    },
    exportPerKwh: {
      type: String,
      required: true,
    },
    day: {
      type: TariffWindowSchema,
      default: null,
    },
    night: {
      type: TariffWindowSchema,
      default: null,
    }
  },
  theme: {
    type: String,
    enum: ["dark", "light"],
    default: "dark",
  },
  units: {
    power: {
      type: String,
      enum: ["W", "kW"],
      default: "W",
    },
    energy:  {
      type: String,
      enum: ["Wh", "kWh"],
      default: "Wh",
    },
  },
  refreshIntervalSec: {
    type: Number,
    default: 10,
    min: 1,
  },
  staleAfterSec: {
    type: Number,
    min: 1,
    default: 120,
  },
  alertThresholds: {
    lowBatterySoc: {
      type: Number,
      min: 0,
      max: 100,
    },
    highConsumptionW: {
      type: Number,
      min: 0,
    },
  },
  dataSourceMode: {
    type: String,
    enum: ["seed"],
    default: "seed",
  },
}, {
  timestamps: true,
  versionKey: false,
  toJSON: toJSONOptions,
});

SiteSettingsSchema.pre("validate", function () {
  const { mode, day, night } = this.tariffs;
  if(mode === "dayNight") {
    if(!day) {
      this.invalidate(
        "tariffs.day",
        "Day tariff is required for dayNight mode",
      );
    }

    if(!night) {
      this.invalidate(
        "tariffs.night",
        "Night tariff is required for dayNight mode",
      );
    }

    if(day && night && day.startLocal === night.startLocal) {
      this.invalidate(
        "tariffs.night.startLocal",
        "Day and night start times must differ",
      );
    }
  }

  if(mode === "flat") {
    if(day !== null) {
      this.invalidate(
        "tariffs.day",
        "Day tariff must be null in flat mode",
      );
    }

    if(night !== null) {
      this.invalidate(
        "tariffs.night",
        "Night tariff must be null in flat mode",
      );
    }
  }

  const { voltageMinV, voltageMaxV } = this.limits;

  if(voltageMinV >= voltageMaxV) {
    this.invalidate(
      "limits.voltageMinV",
      "Minimum voltage must be less than maximum voltage",
    );
  }
});


SiteSettingsSchema.index({ siteId: 1 }, { unique: true });

export const SiteSettingsModel =
  models.SiteSettings || model( "SiteSettings", SiteSettingsSchema, "site_settings");

