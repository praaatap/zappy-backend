import { Express } from 'express';
import express from 'express';
import path from 'path';

export const setupSwagger = (app: Express) => {
  // Serve the openapi.yaml file statically
  app.use('/openapi.yaml', express.static(path.join(process.cwd(), 'openapi.yaml')));

  // Serve the Redoc HTML interface
  app.get('/docs', (req, res) => {
    res.send(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Zappy API Documentation</title>
          <meta charset="utf-8"/>
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <link href="https://fonts.googleapis.com/css?family=Montserrat:300,400,700|Roboto:300,400,700" rel="stylesheet">
          <style>body { margin: 0; padding: 0; }</style>
        </head>
        <body>
          <redoc spec-url='/openapi.yaml'></redoc>
          <script src="https://cdn.redoc.ly/redoc/latest/bundles/redoc.standalone.js"></script>
        </body>
      </html>
    `);
  });
};

