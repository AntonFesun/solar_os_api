
export const phaseValidators = [
  {
    validator: (phases) => phases.length <= 3,
    message: "No more than 3 phases are allowed",
  },
  {
    validator: (phases) => {
      const names = phases.map((item) => item.phase);

      return new Set(names).size === names.length;
    },
    message: "Phases must not repeat",
  },
];
