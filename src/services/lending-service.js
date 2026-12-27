"use strict";
const { NotFoundError, ConflictError } = require("../errors");

function toItemView(item) {                       // dùng chung cho list, create, update
  return {
    id: item.id,
    name: item.name,
    total: item.total,
    available: item.total - item.active_loans,
  };
}

function createLendingService({ itemRepo, loanRepo, userRepo, auditRepo }) {   // nhận repository từ ngoài vào

  async function findOwnLoan(loanId, requesterId) {
    const loan = await loanRepo.findById(loanId);
    if (!loan || loan.userId !== requesterId) throw new NotFoundError("loan", loanId);
    return loan;
  }

  async function recordAudit(event) {
    try {
      await auditRepo.record(event);
    } catch (err) {                                    // loan ĐÃ commit → không báo lỗi cho client
      console.error("Audit write failed:", event, err.message);
    }
  }

  return {
    async listItemsWithAvailability() {
      const items = await itemRepo.listAll();
      return items.map(toItemView);
    },

    async createItem({ name, total }) {
      return toItemView(await itemRepo.create({ name, total }));
    },

    async updateItem(itemId, changes) {
      const item = await itemRepo.findById(itemId);
      if (!item) throw new NotFoundError("item", itemId);          // chỉ để phân biệt 404 với 409

      const updated = await itemRepo.updateIfAllowed(itemId, changes);   // luật thật nằm ở đây
      if (!updated) {
        throw new ConflictError("totalBelowActiveLoans", `Item ${itemId} has more active loans than the new total`);
      }
      return toItemView(updated);
    },

    async listUserLoans(userId) {
      const user = await userRepo.findById(userId);          // user không tồn tại → 404
      if (!user) throw new NotFoundError("user", userId);    // (user tồn tại nhưng chưa mượn gì → [] với 200)
      return loanRepo.listByUser(userId);
    },

    async createLoan({ userId, itemId }) {
      const user = await userRepo.findById(userId);          // tham chiếu chéo DB: kiểm tra ở tầng app
      if (!user) throw new NotFoundError("user", userId);

      const item = await itemRepo.findById(itemId);
      if (!item) throw new NotFoundError("item", itemId);

      const loan = await loanRepo.createIfAvailable({ userId, itemId });
      if (!loan) {
        throw new ConflictError("itemUnavailable", `Item ${itemId} has no available units`);
      }
      await recordAudit({ loanId: loan.id, actorId: userId, action: "loan.created" });
      return loan;
    },

    async getLoanForUser(loanId, requesterId) {
      return findOwnLoan(loanId, requesterId);
    },

    async returnLoan(loanId, requesterId) {
      await findOwnLoan(loanId, requesterId);                 // không phải của mình → 404
      const loan = await loanRepo.returnIfActive(loanId);
      if (!loan) throw new ConflictError("loanAlreadyReturned", `Loan ${loanId} has already been returned`);
      await recordAudit({ loanId, actorId: requesterId, action: "loan.returned" });
      return loan;
    },

    async listLoanAudit(loanId, requesterId) {
      await findOwnLoan(loanId, requesterId);          // loan người khác → 404, như cũ
      return auditRepo.listByLoan(loanId);
    },

  };
}

module.exports = { createLendingService };