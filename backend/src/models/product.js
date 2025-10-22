import { DataTypes } from 'sequelize';
import db from '../db/conection_db.js';
const Product = db.define('Producto', {
    nombre: {
        type: DataTypes.STRING,
        allowNull: false
    },
    descripcion: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: ''
    },
    price: {
        type: DataTypes.DOUBLE,
        allowNull: false
    },
    stock: {
        type: DataTypes.NUMBER,
        allowNull: false,
        defaultValue: 0
    }
}, {
    tableName: 'productos',
    createdAt: false,
    updatedAt: false
});
export default Product;
//# sourceMappingURL=product.js.map