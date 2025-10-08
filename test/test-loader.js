// Custom loader to handle ES modules in tests
import { pathToFileURL } from 'url';
import { dirname } from 'path';

// Store the original import
export async function resolve(specifier, context, defaultResolve) {
  // Handle file URLs
  if (specifier.startsWith('file://')) {
    return { url: specifier };
  }
  
  // Handle relative imports
  if (specifier.startsWith('./') || specifier.startsWith('../')) {
    const base = context.parentURL || pathToFileURL(process.cwd() + '/').href;
    const url = new URL(specifier, base).href;
    return { url };
  }
  
  // Default resolution for node_modules
  return defaultResolve(specifier, context, defaultResolve);
}

// Handle dynamic imports
export async function load(url, context, defaultLoad) {
  // Default load for JavaScript files
  if (url.endsWith('.js')) {
    const result = await defaultLoad(url, { ...context, format: 'module' });
    return result;
  }
  
  // Default load for JSON files
  if (url.endsWith('.json')) {
    const result = await defaultLoad(url, { ...context, format: 'json' });
    return result;
  }
  
  // Default load for other file types
  return defaultLoad(url, context, defaultLoad);
}

// Export the loader
export default {
  resolve,
  load
};
