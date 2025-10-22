import express, {} from 'express';
import routesProducto from '../routes/product.js';
import routesChat from '../routes/chat.js';
import db from '../db/conection_db.js';
import cors from 'cors';
class Server {
    _app;
    _port;
    constructor() {
        this._app = express();
        this._port = process.env.PORT || '3001';
        this._middlewares();
        this._routes();
        this._start();
    }
    _routes() {
        this._app.get('/', (_req, res) => {
            res.json({
                msg: 'API REST Service working',
                version: '1.0'
            });
        });
        this._app.use('/api/productos', routesProducto);
        this._app.use('/api/chat', routesChat);
    }
    _middlewares() {
        this._app.use(cors());
        this._app.use(express.json());
    }
    async _dbConnect() {
        try {
            await db.authenticate();
            console.log('Base de datos conectada');
        }
        catch (err) {
            console.error('Error al conectar la base de datos:', err);
        }
    }
    _listen() {
        this._app.listen(this._port, () => {
            console.log(`${this._port}`);
        });
    }
    async _start() {
        await this._dbConnect();
        this._listen();
    }
}
export default Server;
//# sourceMappingURL=server.js.map