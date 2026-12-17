export function createEquipmentController(service) {
  return {
    list(req, res) {
      const { category = '', inStock = '', q = '' } = req.query;
      const items = service.listEquipment({
        category,
        inStock: inStock === 'true' || inStock === '1',
        q,
      });
      return res.status(200).json({ items });
    },

    getById(req, res) {
      const item = service.getEquipmentById(req.params.id);
      return res.status(200).json({ item });
    },

    create(req, res) {
      const item = service.createEquipment(req.body);
      return res.status(201).json({ item });
    },

    update(req, res) {
      const item = service.updateEquipment(req.params.id, req.body);
      return res.status(200).json({ item });
    },

    remove(req, res) {
      const result = service.deleteEquipment(req.params.id);
      return res.status(200).json(result);
    },
  };
}
