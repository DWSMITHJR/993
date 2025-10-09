module.exports = {
  timeout: 30000,
  require: ['./test/test-helper.cjs'],
  extension: ['cjs'], // Only use .cjs for CommonJS
  recursive: true,
  exit: true,
  color: true,
  reporter: 'spec',
  slow: 1000,
  ui: 'bdd',
  ignore: ['node_modules/**', 'dist/**', '**/*.mjs', '**/*.js'],
  watch: false,
  file: [
    'test/health.test.cjs',
    'test/health-api.test.cjs',
    'test/simple-api.test.cjs'
  ],
  'watch-files': ['test/**/*.cjs'],
  'watch-ignore': ['node_modules', 'dist'],
  'loader': 'test/test-loader.cjs',
  'node-option': ['experimental-vm-modules', 'no-warnings']
};
