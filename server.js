const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mysql = require('mysql2/promise');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.json());
app.use(express.static('public'));

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'app_realtime'
});



io.on('connection', async (socket) => {
  // Read: enviar lista inicial al conectarse
  const [rows] = await pool.query('SELECT * FROM items ORDER BY id DESC');
  socket.emit('items:init', rows);

  // Create
  socket.on('item:create', async ({ nombre }) => {
    if (!nombre?.trim()) return;
    const [result] = await pool.query(
      'INSERT INTO items (nombre) VALUES (?)',
      [nombre.trim()]
    );
    const [created] = await pool.query('SELECT * FROM items WHERE id = ?', [
      result.insertId
    ]);
    io.emit('item:created', created[0]);
  });

  // Update
  socket.on('item:update', async ({ id, nombre, completado }) => {
    await pool.query(
      'UPDATE items SET nombre = ?, completado = ? WHERE id = ?',
      [nombre, Boolean(completado), id]
    );
    const [updated] = await pool.query('SELECT * FROM items WHERE id = ?', [id]);
    if (updated[0]) io.emit('item:updated', updated[0]);
  });

  // Delete
  socket.on('item:delete', async (id) => {
    await pool.query('DELETE FROM items WHERE id = ?', [id]);
    io.emit('item:deleted', id);
  });
});

server.listen(3000, () => {
  console.log('Servidor corriendo en http://localhost:3000');
});
