const http = require('http');
const fs = require('fs');
const path = require('path');

const host = '127.0.0.1';
const port = 8080;
const root = __dirname;

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const server = http.createServer((req, res) => {
  const safePath = decodeURIComponent((req.url || '/').split('?')[0]);
  const relativePath = safePath === '/' ? '/space_destroyer.html' : safePath;
  const filePath = path.normalize(path.join(root, relativePath));

  if(!filePath.startsWith(root)){
    res.writeHead(403, {'Content-Type': 'text/plain; charset=utf-8'});
    res.end('Acceso denegado');
    return;
  }

  fs.stat(filePath, (statErr, stats) => {
    if(statErr){
      res.writeHead(404, {'Content-Type': 'text/plain; charset=utf-8'});
      res.end('Archivo no encontrado');
      return;
    }

    const finalPath = stats.isDirectory() ? path.join(filePath, 'space_destroyer.html') : filePath;
    fs.readFile(finalPath, (readErr, data) => {
      if(readErr){
        res.writeHead(500, {'Content-Type': 'text/plain; charset=utf-8'});
        res.end('Error al leer el archivo');
        return;
      }

      const ext = path.extname(finalPath).toLowerCase();
      res.writeHead(200, {'Content-Type': contentTypes[ext] || 'application/octet-stream'});
      res.end(data);
    });
  });
});

server.listen(port, host, () => {
  console.log(`Juego disponible en http://${host}:${port}/space_destroyer.html`);
});
