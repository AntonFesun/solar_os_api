import {DateTime as DataTime} from "luxon";

export const isValidTimezone = (timezone) => {
  return DataTime.now().setZone(timezone).isValid;
}
