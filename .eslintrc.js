module.exports = {
  root: true,
  // Copied as-is from NIZAR22/mbs-forms (frontend/mbs-form.js); kept identical
  // so updates are a straight copy, so it isn't held to this repo's style.
  ignorePatterns: ['site/js/mbs-form.js'],
  extends: ['standard'],
  parserOptions: { ecmaVersion: 2021 },
  env: { node: true, browser: true, jest: true },
  rules: {
    'no-console': 'warn'
  }
}
