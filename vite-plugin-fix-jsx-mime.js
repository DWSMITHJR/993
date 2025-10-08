// Custom Vite plugin to fix JSX MIME type issues
export default function fixJsxMime() {
  return {
    name: 'fix-jsx-mime',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url.endsWith('.jsx')) {
          res.setHeader('Content-Type', 'application/javascript');
        }
        next();
      });
    }
  };
}
