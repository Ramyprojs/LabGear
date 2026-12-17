export function createLoanController(service) {
  return {
    list(req, res) {
      const { status = '', studentId = '', q = '' } = req.query;
      const loans = service.listLoans({ status, studentId, q });
      return res.status(200).json({ loans });
    },

    getById(req, res) {
      const loan = service.getLoanById(req.params.id);
      return res.status(200).json({ loan });
    },

    create(req, res) {
      const loan = service.createLoan(req.body);
      return res.status(201).json({ loan });
    },

    updateStatus(req, res) {
      const result = service.transitionLoanStatus(req.params.id, req.body || {}, req.authUser);
      return res.status(200).json(result);
    },

    remove(req, res) {
      const result = service.deleteLoan(req.params.id);
      return res.status(200).json(result);
    },
  };
}
