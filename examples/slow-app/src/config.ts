const DEFAULTS = {
  currency: 'USD',
  locale: 'en-US',
  showPromo: true,
};

// Copy so components can't mutate the shared defaults.
export const settings = JSON.parse(JSON.stringify(DEFAULTS)) as typeof DEFAULTS;
