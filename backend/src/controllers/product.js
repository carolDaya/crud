import Product from '../models/product.js';
import { runWorkflow } from '../workflows/index.js';
export const getProducts = async (_req, res) => {
    const listProduct = await Product.findAll();
    res.json(listProduct);
};
export const getProduct = async (req, res) => {
    const { id } = req.params;
    const product = await Product.findByPk(id);
    if (product) {
        res.json(product);
    }
    else {
        res.status(404).json({
            msg: `No existe el producto con el id ${id}`
        });
    }
};
export const deleteProduct = async (req, res) => {
    const { id } = req.params;
    const product = await Product.findByPk(id);
    if (!product) {
        res.status(404).json({
            msg: `No existe un producto con el id ${id}`
        });
    }
    else {
        await product.destroy();
        res.json({
            msg: 'El producto fue eliminado con exito!'
        });
    }
};
export const postProduct = async (req, res) => {
    const { body } = req;
    try {
        const created = await Product.create(body);
        // Dispatch workflow asynchronously (don't block response)
        try {
          const plain = created.get ? created.get({ plain: true }) : created;
          runWorkflow('product.created', plain).catch(e => console.error('workflow error', e));
        } catch (e) {
          console.error('failed to dispatch workflow:', e);
        }

        res.json({
            msg: `El producto fue agregado con exito!`,
            product: created.get ? created.get({ plain: true }) : created
        });
    }
    catch (error) {
        console.log(error);
        res.json({
            msg: `Upps ocurrio un error, comuniquese con soporte`
        });
    }
};
export const updateProduct = async (req, res) => {
    const { body } = req;
    const { id } = req.params;
    try {
        const product = await Product.findByPk(id);
        if (product) {
            await product.update(body);
            res.json({ msg: 'El producto fue actualziado con exito' });
        }
        else {
            res.status(404).json({ msg: `No existe un producto con el id ${id}` });
        }
    }
    catch (error) {
        console.log(error);
        res.json({ msg: `Upps ocurrio un error, comuniquese con soporte` });
    }
};
// helpers para uso por herramientas (no ligados a req/res)
export async function createProductFromData(data) {
  // valida data aquí si quieres
  const p = await Product.create({
    name: data.nombre ?? data.name,
    description: data.descripcion ?? data.description,
    price: data.price,
    stock: data.stock
  });
    try {
        const plain = p.get ? p.get({ plain: true }) : p;
        // fire workflow but don't await
        runWorkflow('product.created', plain).catch(e => console.error('workflow error', e));
    } catch (e) {
        console.error('workflow dispatch failed', e);
    }
  return p.toJSON ? p.toJSON() : p;
}
//# sourceMappingURL=product.js.map