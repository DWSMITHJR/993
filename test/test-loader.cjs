// This loader helps Mocha handle ES modules in CommonJS tests
const { pathToFileURL } = require('url');

// Create a custom require that can handle ES modules
const requireESM = async (specifier) => {
  try {
    const module = await import(pathToFileURL(specifier).href);
    return module.default || module;
  } catch (error) {
    console.error(`Error loading module: ${specifier}`, error);
    throw error;
  }
};

// Export the loader
module.exports = {
  async import(specifier) {
    return requireESM(specifier);
  },
  require(specifier) {
    return require(specifier);
  }
};
