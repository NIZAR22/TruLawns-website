module.exports = {
  root: true,
  extends: ['standard'],
  parserOptions: { ecmaVersion: 2021 },
  env: { node: true, browser: true, jest: true },
  rules: {
    'no-console': 'warn'
  }
}
